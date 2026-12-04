# Kubernetes, Prometheus and Grafana

## What's open source

| Tool | Role | License |
|---|---|---|
| Kubernetes | Runs the containers | Apache-2.0 (CNCF) |
| k3s | Lightweight Kubernetes for one server | Apache-2.0 (CNCF) |
| Helm | Installs packaged apps (charts) | Apache-2.0 (CNCF) |
| Prometheus | Collects and stores metrics | Apache-2.0 (CNCF) |
| Grafana | Dashboards for those metrics | AGPL-3.0 (Grafana Labs) |
| Traefik | Ingress (bundled with k3s) | MIT |
| cert-manager | Free HTTPS certificates via Let's Encrypt | Apache-2.0 (CNCF) |

All of them are free to self-host. You pay only for the server they run on.
Grafana Cloud and managed Kubernetes services (EKS, GKE, AKS) are paid hosted versions of the same software.

## Layout

```
deploy/
  k8s/
    base/                 shared manifests: postgres, backend (+ migrations), frontend, ingress
    overlays/dev|uat|prod namespace, host name, per-env settings
  monitoring/
    kube-prometheus-stack-values.yaml
    servicemonitor-backend.yaml
```

Each environment gets its own namespace: `docextract-dev`, `docextract-uat`, `docextract-prod`.
Each namespace has its own Postgres and document storage.

## 1. Get a cluster

Recommended for this project: **k3s on one Linux server**, at least 4 vCPU and 8 GB RAM.
That covers three environments plus monitoring, with OCR.

```bash
# On the server. Replace <PUBLIC_IP> with the server's public IP.
curl -sfL https://get.k3s.io | INSTALL_K3S_EXEC="--tls-san <PUBLIC_IP>" sh -
sudo kubectl get nodes
```

k3s already includes an ingress controller (Traefik) and a default storage class (local-path).

To practise first on your PC, use Docker Desktop's built-in Kubernetes or `kind`.
GitHub can't reach a cluster on your laptop, so you'd apply the manifests by hand there.

### Let GitHub Actions deploy to it

```bash
# On the server: print the kubeconfig with the public IP, base64 on one line.
sudo sed "s/127.0.0.1/<PUBLIC_IP>/" /etc/rancher/k3s/k3s.yaml | base64 -w0
```

Paste the output as the secret `KUBECONFIG_B64` in each GitHub environment (`dev`, `uat`, `prod`).
Then open port **6443** in the server's firewall and set the repository variable `K8S_DEPLOY_ENABLED=true`.

> This gives GitHub Actions admin access to the cluster and exposes the Kubernetes API port.
> It's fine for learning. Later, use a ServiceAccount that can only touch the `docextract-*`
> namespaces, or switch to Argo CD (open source). Argo CD runs inside the cluster and pulls changes,
> so no port has to be open.

## 2. Namespaces and secrets (once per environment)

Secrets are never committed. Create them by hand:

```bash
for env in dev uat prod; do
  kubectl create namespace docextract-$env
  kubectl -n docextract-$env create secret generic docextract-secrets \
    --from-literal=POSTGRES_PASSWORD="$(openssl rand -hex 24)" \
    --from-literal=OPENAI_API_KEY='<key for this env>' \
    --from-literal=GEMINI_API_KEY='<key for this env>'
done
```

- Use a hex password like the one above. It goes into a URL, so `@ : / ? #` would break it.
- Use separate provider keys per environment, each with a spending limit.
- Postgres reads `POSTGRES_PASSWORD` only when its volume is first created. Changing the Secret later does not change the database password.

## 3. Host names

Edit the `value:` under the Ingress patch in each `deploy/k8s/overlays/<env>/kustomization.yaml`.
If you have no domain, use sslip.io, which is free and needs no setup. For example,
`dev.203.0.113.10.sslip.io` resolves to `203.0.113.10`.

For HTTPS, install cert-manager and a Let's Encrypt issuer, then add a `tls:` section to the Ingress.

## 4. First deploy

With `K8S_DEPLOY_ENABLED=true`, push to `dev` or re-run the latest **Build & Deploy** run for `dev`. Check it:

```bash
kubectl -n docextract-dev get pods
kubectl -n docextract-dev logs deploy/backend -c migrate   # migration output
kubectl -n docextract-dev logs deploy/backend              # API logs (JSON)
```

## 5. Prometheus + Grafana

```bash
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm repo update

kubectl create namespace monitoring
kubectl -n monitoring create secret generic grafana-admin \
  --from-literal=admin-user=admin \
  --from-literal=admin-password="$(openssl rand -base64 18)"

helm upgrade --install monitoring prometheus-community/kube-prometheus-stack \
  -n monitoring -f deploy/monitoring/kube-prometheus-stack-values.yaml
```

Open Grafana:

```bash
kubectl -n monitoring get secret grafana-admin -o jsonpath='{.data.admin-password}' | base64 -d; echo
kubectl -n monitoring port-forward svc/monitoring-grafana 3000:80
# http://localhost:3000, user: admin
```

Built-in dashboards work right away. Start with **Kubernetes / Compute Resources / Namespace (Pods)**
and pick `docextract-prod`: CPU, memory and restarts per pod.

## 6. Application metrics (`/metrics`)

The backend doesn't expose Prometheus metrics yet. Add them through the normal flow
(feature branch → dev → uat → prod):

```bash
cd backend
uv add prometheus-fastapi-instrumentator
```

In `backend/src/docextract/api/app.py`:

```python
from prometheus_fastapi_instrumentator import Instrumentator
# ...
    register_error_handlers(application)
    Instrumentator().instrument(application).expose(application, include_in_schema=False)
```

`/metrics` stays internal: the frontend's nginx forwards only `/api/`, and the ingress
points only at the frontend. Once that change is deployed:

```bash
kubectl apply -f deploy/monitoring/servicemonitor-backend.yaml
```

Useful Grafana queries:

| Panel | PromQL |
|---|---|
| Requests/s per env | `sum by (namespace) (rate(http_requests_total{namespace=~"docextract-.*"}[5m]))` |
| p95 latency per env | `histogram_quantile(0.95, sum by (le, namespace) (rate(http_request_duration_seconds_bucket{namespace=~"docextract-.*"}[5m])))` |
| 5xx/s per env | `sum by (namespace) (rate(http_requests_total{namespace=~"docextract-.*", status="5xx"}[5m]))` |

## 7. Before exposing PROD publicly

The API has **no login**. Anyone who finds the URL can upload documents and spend your OpenAI/Gemini credits.
Before sharing the prod URL, put authentication in front of it, for example oauth2-proxy (open source)
or basic auth on the ingress. Also set spending limits on the provider accounts.
For a public showcase, use the GitHub Pages demo (mock mode, no AI calls) instead.
