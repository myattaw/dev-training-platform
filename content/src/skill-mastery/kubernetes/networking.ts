import type { QuestionSource } from '@pracstack/content-model';
import { plain, yaml } from '../helpers';
import { scenarioFamily, selectFamily } from './builders';

/*
 * Services and networking: how Pods reach each other, how Services, DNS,
 * Ingress and the Gateway API expose applications, and how NetworkPolicies
 * restrict traffic. Artifacts (manifests, kubectl commands with their output,
 * resolver files, logs) are shown as text; nothing is run, so every key is
 * reviewed by hand against the Kubernetes and Gateway API documentation.
 */

const services: readonly QuestionSource[] = [
  ...scenarioFamily(
    'k8s-services-pod-network',
    1,
    'Every Pod has an address of its own on the Pod network. Does anything have to translate it on the way to another Pod?',
    [
      {
        key: 'direct',
        question:
          'The `pricing` container listens on port 8080 on all interfaces, and the cluster has no NetworkPolicies. How can the `cart` Pod reach the `pricing` Pod?',
        code: plain(`$ kubectl get pods -o wide
NAME                      READY   STATUS    RESTARTS   AGE   IP            NODE       NOMINATED NODE   READINESS GATES
cart-6d8f7c9b5d-x2kqp     1/1     Running   0          12m   10.244.1.14   worker-1   <none>           <none>
pricing-7b9c4d6f8-m5vtz   1/1     Running   0          12m   10.244.2.31   worker-2   <none>           <none>`),
        correct: 'Directly at `10.244.2.31:8080`; `pricing` sees the source address `10.244.1.14`',
        wrong: [
          'Only at the IP of `worker-2`, which translates the port to the address of the Pod',
          'Not at all before a Service exists; Pods on different nodes are isolated by default',
          'Directly at `localhost:8080`, because the Pods of one cluster share a loopback interface',
        ],
        why: 'In the Kubernetes network model every Pod has its own cluster-wide IP address, and any Pod can reach any other Pod on any node directly, without address translation. So `cart` connects to `10.244.2.31:8080` and `pricing` sees the real Pod address of `cart`. A Service is a convenience on top of that, not a precondition, and `localhost` is shared only by the containers of one Pod.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-services-pod-ip-ephemeral',
    2,
    'Compare the name and the address before and after. What is the lifetime of a Pod IP, and what is designed to outlive it?',
    [
      {
        key: 'replaced-pod',
        question:
          'A client was configured with the address `10.244.1.14` and stops working after the commands below. Which statements are correct?',
        code: plain(`$ kubectl get pods -o wide
NAME                    READY   STATUS    RESTARTS   AGE   IP            NODE       NOMINATED NODE   READINESS GATES
cart-6d8f7c9b5d-x2kqp   1/1     Running   0          3d    10.244.1.14   worker-1   <none>           <none>
$ kubectl delete pod cart-6d8f7c9b5d-x2kqp
pod "cart-6d8f7c9b5d-x2kqp" deleted
$ kubectl get pods -o wide
NAME                    READY   STATUS    RESTARTS   AGE   IP            NODE       NOMINATED NODE   READINESS GATES
cart-6d8f7c9b5d-q8wnz   1/1     Running   0          20s   10.244.1.22   worker-1   <none>           <none>`),
        right: [
          'The replacement Pod has a new IP address; a Pod IP lasts only as long as its Pod',
          'A Service in front of the Pods gives clients one address that stays the same',
        ],
        wrong: [
          'The Deployment moves the old address to the new Pod once the Pod is Ready',
          'The Pod name is stable, so clients should connect to the Pod by its name',
          'The address would have been kept if the Pod had moved to another node',
        ],
        why: 'A Pod IP belongs to one Pod and disappears with it. The Deployment created a replacement with a new name and a new address, and nothing moves the old address over. Clients therefore should not store Pod addresses. A Service has a virtual IP and a DNS name that stay the same while the Pods behind it come and go, and its list of endpoints is updated automatically.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-services-clusterip-default',
    1,
    'The manifest has no `type` field. Which type is the default, and from where can its address be reached?',
    [
      {
        key: 'no-type',
        question: 'Which kind of Service does the manifest below create?',
        code: yaml(`apiVersion: v1
kind: Service
metadata:
  name: quotes
spec:
  selector:
    app: quotes
  ports:
    - port: 80
      targetPort: 8080`),
        correct: '`ClusterIP`: a virtual IP address that is reachable only from inside the cluster',
        wrong: [
          '`NodePort`: a port that is opened on every node for clients outside the cluster',
          '`LoadBalancer`: an external load balancer that the cloud provider sets up',
          '`ExternalName`: a DNS alias for a host name outside the cluster',
        ],
        why: 'When `type` is omitted a Service is of type `ClusterIP`. It receives a virtual IP address from the Service range of the cluster, and Pods (and nodes) can reach the selected Pods through it; nothing outside the cluster can. `NodePort` and `LoadBalancer` build on a cluster IP and must be requested explicitly, and `ExternalName` needs an `externalName` field instead of a selector.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-services-ports',
    2,
    'A Service has a port that clients use and a target port where the container listens. Which of the two does each party care about?',
    [
      {
        key: 'client-address',
        question:
          'A Pod in the namespace `shop` calls the Service below. Which URL reaches the application?',
        code: yaml(`apiVersion: v1
kind: Service
metadata:
  name: catalog
  namespace: shop
spec:
  selector:
    app: catalog
  ports:
    - port: 80
      targetPort: 8080`),
        correct: '`http://catalog:80`',
        wrong: ['`http://catalog:8080`', '`http://localhost:8080`', '`http://shop:80`'],
        why: 'Clients talk to the Service name and the Service `port`, here `catalog:80`. The Service forwards each connection to `targetPort` 8080 on one of the selected Pods, which the client never needs to know. Port 8080 is not open on the Service address, `localhost` is the calling Pod itself, and a namespace name is not a host name.',
      },
      {
        key: 'named-target-port',
        difficulty: 3,
        question:
          'Version 2 of the image listens on port 9090, so the Pod template is changed to `containerPort: 9090` and keeps the port name. What has to change in the Service during the rolling update?',
        code: yaml(`# Deployment (Pod template fragment)
containers:
  - name: api
    image: registry.example.test/tickets-api:1
    ports:
      - name: http
        containerPort: 8080
---
# Service (fragment)
ports:
  - port: 80
    targetPort: http`),
        correct:
          'Nothing: `targetPort: http` is looked up in each Pod, so new Pods are reached on 9090',
        wrong: [
          'The `port` must become 9090: a named target port always mirrors the Service port',
          'The `targetPort` must become 9090: a port name is resolved once, at creation',
          'The Service must be recreated: the ports of a Service cannot be edited',
        ],
        why: 'A `targetPort` may be the name of a container port. The name is resolved for each Pod separately, so during the update old Pods receive traffic on 8080 and new Pods on 9090 through the same Service. That is the reason to name ports: the number can change without touching the Service or its clients. The Service `port` stays 80, and Service ports can be edited anyway.',
      },
      {
        key: 'undeclared-container-port',
        difficulty: 4,
        question:
          'The process in the container below listens on port 8080 on all interfaces. A teammate says the Service cannot work, because the Pod template declares no `containerPort`. What actually happens?',
        code: yaml(`# Deployment (Pod template fragment)
metadata:
  labels:
    app: thumbnailer
spec:
  containers:
    - name: thumbnailer
      image: registry.example.test/thumbnailer:3
---
# Service (fragment)
selector:
  app: thumbnailer
ports:
  - port: 80
    targetPort: 8080`),
        correct:
          'It works: `containerPort` is informational, and traffic is sent to 8080 of each Pod',
        wrong: [
          'It fails: without a declared `containerPort` the kubelet keeps the port closed',
          'It fails: an EndpointSlice lists only the ports that the Pod template declares',
          'It works only after the port is given a name that the Service refers to',
        ],
        why: 'Declaring a container port documents it and lets it be named; it does not open anything, and leaving it out does not close anything. A numeric `targetPort` is simply the port on the Pod IP to which connections are sent, so the Service works as long as the process listens there. Only a named `targetPort` depends on the declaration, because the name has to be found in the Pod.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-services-nodeport',
    2,
    'In `80:31080/TCP` one number belongs to the cluster IP and one to the nodes. Which address exists outside the cluster?',
    [
      {
        key: 'outside-address',
        question:
          'One node of the cluster has the IP address `192.168.10.21`. Which URL does a laptop on the same network as the nodes use to reach the application?',
        code: plain(`$ kubectl get service storefront
NAME         TYPE       CLUSTER-IP    EXTERNAL-IP   PORT(S)        AGE
storefront   NodePort   10.96.45.12   <none>        80:31080/TCP   6m`),
        correct: '`http://192.168.10.21:31080`',
        wrong: [
          '`http://192.168.10.21:80`',
          '`http://10.96.45.12:31080`',
          '`http://10.96.45.12:80`',
        ],
        why: 'A `NodePort` Service opens the node port, here 31080, on the nodes and forwards it to the Service. From outside the cluster the address is therefore a node IP and the node port. Port 80 is the Service port on the cluster IP `10.96.45.12`, and a cluster IP is a virtual address that only exists inside the cluster, so the laptop cannot use it.',
      },
      {
        key: 'range',
        difficulty: 3,
        question:
          'The cluster uses the default settings of the API server. What happens when the manifest below is applied?',
        code: yaml(`apiVersion: v1
kind: Service
metadata:
  name: storefront
spec:
  type: NodePort
  selector:
    app: storefront
  ports:
    - port: 80
      targetPort: 8080
      nodePort: 8080`),
        correct: 'It is rejected: 8080 is outside the default node port range of 30000 to 32767',
        wrong: [
          'It is accepted: every node then listens on 8080 and on a random high port',
          'It is accepted: only the control plane nodes then listen on port 8080',
          'It is accepted: the API server silently replaces 8080 with a free high port',
        ],
        why: 'Node ports come from a range that the API server is configured with, by default 30000-32767. If `nodePort` is omitted, a free port from the range is allocated; if it is set, it must be inside the range (and free), otherwise the request fails. A node port is opened on the nodes of the cluster in general, not only on the control plane, and the value is never replaced silently.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-services-loadbalancer',
    3,
    'Who creates the load balancer that this type asks for? And which simpler Service types does a `LoadBalancer` Service include?',
    [
      {
        key: 'pending',
        question:
          'The output below is from a local test cluster in which nothing provides load balancers, and it has looked like this for 25 minutes. Which statements are correct?',
        code: plain(`$ kubectl get service shop-web
NAME       TYPE           CLUSTER-IP     EXTERNAL-IP   PORT(S)        AGE
shop-web   LoadBalancer   10.96.118.40   <pending>     80:31544/TCP   25m`),
        right: [
          'No component provisions load balancers here, so no external address is assigned',
          'The Service still answers on its cluster IP and on port 31544 of the nodes',
        ],
        wrong: [
          'The Service has no endpoints: `<pending>` means that no Pod matches the selector',
          'kube-proxy assigns the external address as soon as all selected Pods are Ready',
          'Until the address arrives, Pods in the cluster cannot connect to the Service',
          'The value turns into a node IP after the first request from outside arrives',
        ],
        why: 'Kubernetes does not contain a load balancer; a `LoadBalancer` Service asks an implementation, usually the integration with a cloud provider, to create one and to report its address in the status. Without such a component the external IP stays pending. The Service is still a working `NodePort` and `ClusterIP` Service, as the cluster IP and the node port 31544 in the output show. The column says nothing about endpoints, and kube-proxy never assigns external addresses.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-services-headless',
    3,
    '`clusterIP: None` means there is no virtual IP to hand out. What can the DNS server return instead?',
    [
      {
        key: 'dns-answer',
        question:
          'Three Pods with the label `app: ledger-db` are Ready. What does a DNS lookup of `ledger-db` return to a Pod in the same namespace?',
        code: yaml(`apiVersion: v1
kind: Service
metadata:
  name: ledger-db
spec:
  clusterIP: None
  selector:
    app: ledger-db
  ports:
    - port: 5432`),
        correct: 'The IP addresses of the three Pods; no virtual IP exists and nothing is proxied',
        wrong: [
          'One virtual IP address, behind which kube-proxy spreads the connections',
          'A CNAME record that points at the DNS name of the first Pod in the set',
          'Nothing: a Service without a cluster IP is not registered in the cluster DNS',
        ],
        why: 'A Service with `clusterIP: None` is headless. No cluster IP is allocated and kube-proxy does not handle it, so there is no load balancing by the platform. Because it has a selector, EndpointSlices are still created, and the cluster DNS answers a lookup of the Service name with A records that point straight at the ready Pods. The client chooses which address to use. CNAME answers belong to `ExternalName` Services.',
      },
      {
        key: 'statefulset-pod-record',
        difficulty: 4,
        question:
          'A client must always talk to the second replica of the StatefulSet below, not to a random one. Which name resolves to that Pod only?',
        code: yaml(`apiVersion: v1
kind: Service
metadata:
  name: queue-hs
  namespace: messaging
spec:
  clusterIP: None
  selector:
    app: queue
  ports:
    - port: 5672
---
apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: queue
  namespace: messaging
spec:
  serviceName: queue-hs
  replicas: 3
  selector:
    matchLabels:
      app: queue
  # template omitted`),
        correct: '`queue-1.queue-hs.messaging.svc.cluster.local`',
        wrong: [
          '`queue-1.messaging.svc.cluster.local`',
          '`queue-hs-1.messaging.svc.cluster.local`',
          '`queue-1.queue.messaging.pod.cluster.local`',
        ],
        why: 'The Pods of a StatefulSet are named after it with an ordinal that starts at 0, so the second replica is `queue-1`. Through the headless Service named in `serviceName`, each Pod gets a DNS record of the form `<pod>.<service>.<namespace>.svc.<cluster domain>`. The Service name `queue-hs` must therefore be part of the name. The Service name alone returns all ready Pods, and the other forms do not exist.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-services-externalname',
    2,
    'This type has no selector and no endpoints. At which layer does it work: packets or names?',
    [
      {
        key: 'cname',
        question: 'Which statements about the Service below are correct?',
        code: yaml(`apiVersion: v1
kind: Service
metadata:
  name: partner-db
  namespace: billing
spec:
  type: ExternalName
  externalName: db.billing-partner.example`),
        right: [
          'A lookup of `partner-db.billing` returns a CNAME record for `db.billing-partner.example`',
          'No cluster IP and no proxying are set up; the client connects to the external host',
        ],
        wrong: [
          'kube-proxy forwards connections to the external host through a virtual IP address',
          'The control plane resolves the host once and stores its address in an EndpointSlice',
          'The Service is invalid until a selector that matches at least one Pod is added',
          'The cluster DNS answers with an A record that holds the cluster IP of the Service',
        ],
        why: 'An `ExternalName` Service is an alias in the cluster DNS: a lookup of the Service name is answered with a CNAME record for the value of `externalName`, and the client then resolves and contacts that host itself. No cluster IP is allocated, no EndpointSlices exist, and kube-proxy is not involved. The type takes no selector. It lets Pods use a stable in-cluster name for something that lives outside.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-services-selector-mismatch',
    3,
    'A Service finds its Pods by labels only. Put the selector next to the labels the Pods really carry.',
    [
      {
        key: 'label-typo',
        question:
          'Requests to the Service `orders` fail, although its Pods run. What is the cause?',
        code: plain(`$ kubectl get service orders -o jsonpath='{.spec.selector}'
{"app":"orders-api"}
$ kubectl get pods --show-labels
NAME                      READY   STATUS    RESTARTS   AGE   LABELS
orders-5c7d9f8b6c-hx4lp   1/1     Running   0          9m    app=orders,pod-template-hash=5c7d9f8b6c
orders-5c7d9f8b6c-t9wqk   1/1     Running   0          9m    app=orders,pod-template-hash=5c7d9f8b6c
$ kubectl get endpointslices -l kubernetes.io/service-name=orders
# one EndpointSlice is listed; its ENDPOINTS column contains no addresses`),
        correct:
          'The selector `app=orders-api` matches no Pod: the Pods carry the label `app=orders`',
        wrong: [
          'The Pods are not Ready yet, so their addresses were left out of the EndpointSlice',
          'The `targetPort` is wrong, which removes the Pod addresses from the EndpointSlice',
          'The label `pod-template-hash` must also appear in the selector of the Service',
        ],
        why: 'A Service selects Pods whose labels contain every key and value of its selector. The Pods are labeled `app=orders`, the selector asks for `app=orders-api`, so nothing matches and the EndpointSlice stays empty. The Pods show `1/1`, so readiness is not the problem. A wrong `targetPort` would still list the Pod addresses, and extra labels on a Pod never prevent a match.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-services-readiness',
    3,
    'Being selected is not enough to receive traffic. Which Pod condition decides whether an address is used?',
    [
      {
        key: 'not-ready',
        question:
          'The selector of the Service `search` matches both Pods below, but clients cannot connect. What explains it, and what happens once the probe succeeds?',
        code: plain(`$ kubectl get pods -l app=search
NAME                      READY   STATUS    RESTARTS   AGE
search-84f6d5c7b9-2mzkd   0/1     Running   0          4m
search-84f6d5c7b9-pl7vx   0/1     Running   0          4m
$ kubectl describe pod search-84f6d5c7b9-2mzkd
# the events repeat a warning that the readiness probe failed with HTTP status 503`),
        correct:
          'Pods that are not Ready receive no Service traffic; they are used again once they are Ready',
        wrong: [
          'The selector is wrong: a Pod that shows `Running` is always used by a matching Service',
          'The Service must be recreated: its endpoints are computed only when it is created',
          'The failed probe restarts the containers, and the Service waits for the restart',
        ],
        why: 'A Service sends traffic only to selected Pods that are Ready. `0/1` under READY means the container runs but its readiness probe fails, so both addresses are marked not ready and no backend is left. The endpoint data follows the Pods continuously: when the probe passes, the Pods become ready endpoints without any change to the Service. Restarting containers is what a failing liveness probe does, not a readiness probe.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-services-target-port-mismatch',
    4,
    'The endpoint list is not empty, so the selector found Pods. What else must be true about the port in that list?',
    [
      {
        key: 'refused',
        question:
          'Clients of the Service `reports` get "connection refused". Which change fixes it?',
        code: plain(`$ kubectl get service reports
NAME      TYPE        CLUSTER-IP     EXTERNAL-IP   PORT(S)   AGE
reports   ClusterIP   10.96.201.77   <none>        80/TCP    15m
$ kubectl get endpointslices -l kubernetes.io/service-name=reports
NAME            ADDRESSTYPE   PORTS   ENDPOINTS                 AGE
reports-x7k2m   IPv4          8080    10.244.1.9,10.244.2.4     15m
$ kubectl logs deployment/reports
server listening on 0.0.0.0:3000`),
        correct: 'Set `targetPort` of the Service to 3000, the port the process listens on',
        wrong: [
          'Set `port` of the Service to 3000, so that clients connect to the right port',
          'Correct the selector of the Service, because it matches the wrong Pods',
          'Change the Service to `type: NodePort`, so that the Pod port is opened',
        ],
        why: 'The EndpointSlice lists two Pod addresses, so the selector matches and the Pods are Ready. Its PORTS column shows 8080, the target port, but the process listens on 3000: connections are forwarded to a port where nothing listens and are refused. Pointing `targetPort` at 3000 fixes it while clients keep using port 80. Changing `port` only changes what clients must dial, and the Service type is unrelated.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-services-endpointslices',
    2,
    'An EndpointSlice records where traffic is sent, not where clients connect. Which port and which addresses are those?',
    [
      {
        key: 'read-columns',
        question:
          'The Service `lookup` has `port: 80`. What do the value 9200 and the addresses in the output stand for?',
        code: plain(`$ kubectl get endpointslices -l kubernetes.io/service-name=lookup
NAME           ADDRESSTYPE   PORTS   ENDPOINTS                AGE
lookup-k7x2p   IPv4          9200    10.244.1.8,10.244.3.5    4d`),
        correct: 'The target port on the Pods, and the IP addresses of the selected Pods',
        wrong: [
          'The port of the Service, and the cluster IP addresses assigned to it',
          'The node port of the Service, and the IP addresses of the nodes',
          'The target port on the Pods, and the IP addresses of their nodes',
        ],
        why: 'The control plane keeps EndpointSlices for every Service with a selector. Each lists the backends: the IP addresses of the Pods that the selector matched, and the port on those Pods that traffic is sent to, which is the `targetPort` (9200), not the Service port (80). A Service has one cluster IP, which is shown by `kubectl get service`, and node addresses do not appear here.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-services-endpoints-api',
    3,
    'Two APIs describe the backends of a Service. Which one is current, and how is an object of it tied to its Service?',
    [
      {
        key: 'old-and-new',
        question:
          'A runbook contains both commands below. Which statements about the two APIs are correct?',
        code: plain(`# written years ago
$ kubectl get endpoints lookup

# added recently
$ kubectl get endpointslices -l kubernetes.io/service-name=lookup`),
        right: [
          'The Endpoints API is deprecated (since v1.33); EndpointSlice is the API to use now',
          'A Service can have several EndpointSlices; the label `kubernetes.io/service-name` ties them to it',
        ],
        wrong: [
          'EndpointSlices exist for headless Services only; other Services still rely on Endpoints',
          'An EndpointSlice lists node addresses, whereas an Endpoints object lists Pod addresses',
          'An EndpointSlice must be written by hand for every Service that has a selector',
          'An EndpointSlice is matched to its Service by having exactly the same name',
        ],
        why: 'EndpointSlice (`discovery.k8s.io/v1`) is the current API for the backends of a Service; the older Endpoints API has been deprecated since Kubernetes v1.33 and exists for compatibility. A Service may be spread over several slices, which is why they have generated names and are found through the label `kubernetes.io/service-name`. For a Service with a selector the control plane writes them automatically, with Pod addresses, for every Service type that has a selector.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-services-expose',
    2,
    '`kubectl expose` writes a Service for you. Where does it take the selector from, and which type does it use unless told otherwise?',
    [
      {
        key: 'deployment',
        question:
          'The Deployment `invoices` has the selector `matchLabels: {app: invoices}`. What does the command below create?',
        code: plain(`$ kubectl expose deployment invoices --port=80 --target-port=8080
service/invoices exposed`),
        correct:
          'A `ClusterIP` Service `invoices` that selects `app=invoices` and forwards 80 to 8080',
        wrong: [
          'A `NodePort` Service `invoices` that opens port 80 on every node of the cluster',
          'A `ClusterIP` Service `invoices-svc` without a selector, to be completed by hand',
          'A `LoadBalancer` Service `invoices` that forwards port 8080 to port 80',
        ],
        why: '`kubectl expose` creates a Service for an existing resource. It reuses the selector of the Deployment, names the Service after the resource unless `--name` is given, and uses the type `ClusterIP` unless `--type` says otherwise. `--port` is the port of the Service and `--target-port` the port on the Pods, so clients use `invoices:80` and the containers receive the traffic on 8080.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-services-dns-names',
    1,
    'The cluster DNS has a record for every Service. Which part of the full name may be left out, and by whom?',
    [
      {
        key: 'same-namespace',
        question:
          'A Pod in the namespace `shop` needs a host name for the Service below. Which statement is correct?',
        code: plain(`$ kubectl get service -n shop
NAME   TYPE        CLUSTER-IP     EXTERNAL-IP   PORT(S)    AGE
cart   ClusterIP   10.96.37.201   <none>        8080/TCP   2d`),
        correct: 'The short name `cart` is enough, because the Pod is in the same namespace',
        wrong: [
          'Only `cart.shop.svc.cluster.local` works, because Pods do not expand short names',
          'The name of a Pod behind it must be used, because a Service has no DNS name',
          'The name `shop` must be used, because DNS records are created per namespace',
        ],
        why: 'Every Service gets a DNS record of the form `<service>.<namespace>.svc.<cluster domain>`, here `cart.shop.svc.cluster.local`. The resolver configuration of a Pod contains search domains that start with its own namespace, so from a Pod in `shop` the plain name `cart` is completed to the full name. The full name also works; it is just not required. A namespace name on its own resolves to nothing.',
      },
      {
        key: 'other-namespace',
        difficulty: 3,
        question:
          'The Service `inventory` is in the namespace `stock` and listens on port 8080. The command below is run in a Pod in the namespace `web`. Which host name makes the request work?',
        code: plain(`$ kubectl exec -n web deploy/frontend -- wget -qO- http://inventory:8080/items
# fails: the name inventory cannot be resolved`),
        correct:
          '`inventory.stock`, because short names are searched in the namespace of the caller',
        wrong: [
          '`stock.inventory`, because the namespace comes before the name of the Service',
          '`inventory.web`, because a Service must be addressed through the namespace of the caller',
          'None: a Service can be reached only by Pods in its own namespace',
        ],
        why: 'A name without a namespace is completed with the namespace of the calling Pod, so `inventory` becomes `inventory.web.svc.cluster.local`, which does not exist. Adding the namespace of the Service, `inventory.stock`, lets the search domain `svc.cluster.local` complete it to the real record. The order is Service first, then namespace. Namespaces do not isolate network traffic by themselves; only names are scoped.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-services-dns-qualified',
    3,
    'Append each search domain to each candidate in turn. Which results are records that really exist?',
    [
      {
        key: 'which-resolve',
        question:
          'The file below is from a Pod in the namespace `shop`. The Service `ledger` exists only in the namespace `finance`. Which names resolve to that Service from this Pod?',
        code: plain(`$ kubectl exec -n shop deploy/checkout -- cat /etc/resolv.conf
search shop.svc.cluster.local svc.cluster.local cluster.local
nameserver 10.96.0.10
options ndots:5`),
        right: ['`ledger.finance`', '`ledger.finance.svc.cluster.local`'],
        wrong: [
          '`ledger`',
          '`finance.ledger`',
          '`ledger.svc.cluster.local`',
          '`ledger.finance.pod.cluster.local`',
        ],
        why: 'The record of the Service is `ledger.finance.svc.cluster.local`. That full name works as written, and `ledger.finance` is completed to it by the search domain `svc.cluster.local`. The bare name `ledger` only becomes `ledger.shop.svc.cluster.local`, which does not exist. `finance.ledger` has the parts in the wrong order, `ledger.svc.cluster.local` lacks the namespace, and names under `pod.cluster.local` are for Pod addresses, not for Services.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-services-resolv-conf',
    4,
    'Count the dots in the name and compare with `ndots`. Is the search list used first, and in which order?',
    [
      {
        key: 'search-order',
        question:
          'A process in the Pod with the resolver file below looks up `cache.tools`. The Service `cache` exists in the namespace `tools`; the namespace `shop` has no Service named `tools`. Which query returns the address?',
        code: plain(`search shop.svc.cluster.local svc.cluster.local cluster.local
nameserver 10.96.0.10
options ndots:5`),
        correct: 'The second: `cache.tools.svc.cluster.local`, built from the second search domain',
        wrong: [
          'The first: `cache.tools.shop.svc.cluster.local`, built from the first search domain',
          'A query for `cache.tools` as written: a name that contains a dot is never expanded',
          'The third: `cache.tools.cluster.local`, built from the last search domain',
        ],
        why: 'With `ndots:5`, a name with fewer than five dots is first tried with each search domain appended, in order. `cache.tools` has one dot, so the resolver asks for `cache.tools.shop.svc.cluster.local` (no such record), then for `cache.tools.svc.cluster.local`, which is the record of the Service `cache` in the namespace `tools`. The lookup stops there. The name as written would only be tried after the whole search list.',
      },
      {
        key: 'external-name-ndots',
        difficulty: 5,
        question:
          'A Pod calls an external API very often. With query logging enabled, CoreDNS shows the pattern below for every call. The application must keep resolving Services by their short names, and the cluster configuration must not change. Why do the first three queries happen, and what avoids them?',
        code: plain(`# /etc/resolv.conf of the Pod
search shop.svc.cluster.local svc.cluster.local cluster.local
nameserver 10.96.0.10
options ndots:5

# names queried at CoreDNS for one call, in order
api.payments.example.com.shop.svc.cluster.local.   NXDOMAIN
api.payments.example.com.svc.cluster.local.        NXDOMAIN
api.payments.example.com.cluster.local.            NXDOMAIN
api.payments.example.com.                          NOERROR`),
        correct:
          'The name has fewer than five dots, so the search list is tried first; a trailing dot avoids it',
        wrong: [
          'CoreDNS forwards external names only after three attempts; a larger `cache` value avoids it',
          'The Pod has `dnsPolicy: Default`; setting `dnsPolicy: ClusterFirst` avoids the extra queries',
          'The name has more than two dots, so it counts as a Service; `dnsPolicy: Default` avoids it',
        ],
        why: '`api.payments.example.com` has three dots, fewer than `ndots:5`, so the resolver in the Pod appends every search domain before it tries the name itself: three useless queries per lookup. Writing the name fully qualified, `api.payments.example.com.` with a trailing dot, makes the resolver skip the search list, and short Service names keep working. The queries come from the client, not from CoreDNS, and the search list shown is the one `ClusterFirst` produces; `Default` would lose the cluster names.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-services-dns-policy',
    4,
    'A Pod on the host network does not get the cluster resolver configuration automatically. Which policy asks for it explicitly?',
    [
      {
        key: 'host-network',
        question:
          'The Pod below cannot resolve `metrics-store.monitoring`, a Service that exists; other Pods can. It must stay on the host network. Which change fixes the lookup?',
        code: yaml(`apiVersion: v1
kind: Pod
metadata:
  name: node-agent
  namespace: monitoring
spec:
  hostNetwork: true
  containers:
    - name: agent
      image: registry.example.test/node-agent:2`),
        correct: 'Set `dnsPolicy: ClusterFirstWithHostNet`, so the Pod uses the cluster DNS',
        wrong: [
          'Set `dnsPolicy: Default`, the policy that sends cluster names to CoreDNS first',
          'Set `dnsPolicy: None`, so the kubelet fills in the cluster DNS address itself',
          'Set `subdomain: monitoring`, so the namespace is added to the search list',
        ],
        why: "When `dnsPolicy` is not set it is `ClusterFirst`, but for a Pod with `hostNetwork: true` that falls back to the behavior of `Default`: the Pod inherits the resolver configuration of its node, which knows nothing of Service names. `ClusterFirstWithHostNet` requests the cluster DNS explicitly for such Pods. `Default`, despite its name, is the node-inheriting policy, `None` requires a complete `dnsConfig` written by you, and `subdomain` is about the Pod's own DNS name.",
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-services-coredns-corefile',
    3,
    'Read the Corefile plugin by plugin. One of them answers names of the cluster domain; where do all other names go?',
    [
      {
        key: 'forward',
        question:
          'The ConfigMap below configures the cluster DNS. A Pod looks up `registry.example.org`, a name outside the cluster. Which line decides what happens to that query?',
        code: yaml(`apiVersion: v1
kind: ConfigMap
metadata:
  name: coredns
  namespace: kube-system
data:
  Corefile: |
    .:53 {
        errors
        health
        ready
        kubernetes cluster.local in-addr.arpa ip6.arpa {
            pods insecure
            fallthrough in-addr.arpa ip6.arpa
        }
        forward . /etc/resolv.conf
        cache 30
        loop
        reload
    }`),
        correct:
          '`forward . /etc/resolv.conf`: it is passed on to the resolvers listed in that file',
        wrong: [
          '`kubernetes cluster.local ...`: that plugin answers every name, inside or outside',
          '`cache 30`: names outside the cluster can be answered from the cache only',
          '`loop`: the query is returned to the Pod, which then asks the node resolver',
        ],
        why: 'The `kubernetes` plugin answers names in the cluster domain `cluster.local` (and reverse lookups) from the Services and Pods it watches. Everything else is handled by `forward`: here the query is sent to the upstream resolvers in the `/etc/resolv.conf` of the CoreDNS Pod. `cache` only keeps answers for a while, and `loop` detects forwarding loops and stops CoreDNS if it finds one; neither decides where a query goes.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-services-coredns-objects',
    3,
    'Three objects make up the cluster DNS: something that runs, something with a stable address, and something that holds configuration.',
    [
      {
        key: 'kube-system',
        question:
          'The output below is from a cluster created with default settings. Which statements are correct?',
        code: plain(`$ kubectl get deployment,service,configmap -n kube-system
# lines for other objects are left out
NAME                      READY   UP-TO-DATE   AVAILABLE   AGE
deployment.apps/coredns   2/2     2            2           40d

NAME               TYPE        CLUSTER-IP   EXTERNAL-IP   PORT(S)                  AGE
service/kube-dns   ClusterIP   10.96.0.10   <none>        53/UDP,53/TCP,9153/TCP   40d

NAME                DATA   AGE
configmap/coredns   1      40d

$ kubectl exec deploy/checkout -- cat /etc/resolv.conf
search default.svc.cluster.local svc.cluster.local cluster.local
nameserver 10.96.0.10
options ndots:5`),
        right: [
          'Pods send DNS queries to the cluster IP of the Service `kube-dns`, and CoreDNS Pods answer',
          'Name resolution is customized by editing the Corefile in the ConfigMap `coredns`',
        ],
        wrong: [
          'The Service name shows that the older kube-dns server is running next to CoreDNS',
          'Every node runs its own CoreDNS, and a Pod always queries the one on its node',
          'The ConfigMap stores one DNS record per Service, which CoreDNS reloads from it',
          'The address `10.96.0.10` is a Pod IP, so it changes whenever CoreDNS restarts',
        ],
        why: 'CoreDNS runs as a Deployment in `kube-system` and is reached through a Service that is still named `kube-dns` for backward compatibility. The kubelet writes the cluster IP of that Service into the `/etc/resolv.conf` of each Pod, so the address is stable while CoreDNS Pods come and go. CoreDNS reads its configuration, the Corefile, from the ConfigMap `coredns`; the records themselves are computed from the Services and EndpointSlices it watches through the API.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-services-kube-proxy',
    3,
    'A cluster IP is not assigned to any network interface. Which component on each node makes packets for it arrive at a Pod?',
    [
      {
        key: 'role',
        question:
          'The DaemonSet below runs in a cluster that uses the default Service proxy. Which statements describe what its Pods do?',
        code: plain(`$ kubectl get daemonset kube-proxy -n kube-system
NAME         DESIRED   CURRENT   READY   UP-TO-DATE   AVAILABLE   NODE SELECTOR            AGE
kube-proxy   3         3         3       3            3           kubernetes.io/os=linux   40d`),
        right: [
          'They watch Services and EndpointSlices and program forwarding rules on their node',
          'Those rules redirect a connection to a cluster IP to one of the ready endpoints',
        ],
        wrong: [
          'They assign an IP address to every new Pod that is started on their node',
          'They answer DNS queries for the names of Services on port 53 of each node',
          'They run on control plane nodes only and relay all Service traffic through them',
          'They balance connections to headless Services across the Pods by Pod name',
        ],
        why: 'kube-proxy runs on every node. It watches Service and EndpointSlice objects and keeps packet forwarding rules on the node up to date (with iptables or nftables on Linux), so that a connection to a cluster IP and port is redirected to one ready backend. It is not in the data path as a process on the control plane. Pod addresses come from the network plugin, names from CoreDNS, and headless Services are not handled by kube-proxy at all.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-services-session-affinity',
    2,
    'By default each new connection may land on any ready Pod. What does this field tie the choice to?',
    [
      {
        key: 'client-ip',
        question: 'What does the field `sessionAffinity` change for the Service below?',
        code: yaml(`apiVersion: v1
kind: Service
metadata:
  name: basket
spec:
  selector:
    app: basket
  sessionAffinity: ClientIP
  ports:
    - port: 80
      targetPort: 8080`),
        correct: 'Connections from the same client IP address keep going to the same Pod',
        wrong: [
          'Only clients whose IP address is on an allow list may open connections',
          'The Service keeps the same cluster IP address when it is deleted and recreated',
          'Each client is sent to a Pod on the node that is closest to that client',
        ],
        why: 'The default `sessionAffinity: None` lets every new connection go to any ready endpoint. With `ClientIP`, the proxy remembers the source address and sends later connections from that address to the same Pod, for a configurable time (three hours by default). It is not an access control feature, has nothing to do with how cluster IPs are allocated, and does not consider where the client is located.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-services-external-traffic-policy',
    4,
    'With `Local`, a node hands external traffic only to Pods that run on that same node. What if it has none?',
    [
      {
        key: 'node-without-endpoint',
        question:
          'The cluster has the nodes `worker-1`, `worker-2` and `worker-3`. An external client sends a request to port 30080 of `worker-3`. What happens to it?',
        code: plain(`$ kubectl get service media -o yaml
# fragment
spec:
  type: NodePort
  externalTrafficPolicy: Local
  selector:
    app: media
  ports:
    - port: 80
      targetPort: 8080
      nodePort: 30080
$ kubectl get pods -l app=media -o wide
NAME                     READY   STATUS    RESTARTS   AGE   IP            NODE       NOMINATED NODE   READINESS GATES
media-66b8f7d9c4-7hjqs   1/1     Running   0          1h    10.244.1.40   worker-1   <none>           <none>
media-66b8f7d9c4-zk2wd   1/1     Running   0          1h    10.244.2.18   worker-2   <none>           <none>`),
        correct: 'It is not forwarded: with `Local`, a node serves only endpoints on that node',
        wrong: [
          'It is forwarded to a Pod on another node, as for every `NodePort` Service',
          'It is answered with a redirect to `worker-1`, the first node with an endpoint',
          'It is rejected on all three nodes, because `Local` switches node ports off',
        ],
        why: '`externalTrafficPolicy` is `Cluster` by default: any node accepts the traffic and may pass it to a Pod on another node. With `Local`, a node forwards external traffic only to ready endpoints that run on itself, and if it has none, as `worker-3` here, the traffic is not forwarded at all. Requests to port 30080 of `worker-1` or `worker-2` still work. Nothing at this layer sends HTTP redirects.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-services-loopback-bind',
    5,
    'Work along the path: the name, the endpoint list, the Pod address, the process. At which hop does the first failure appear?',
    [
      {
        key: 'trace',
        question:
          'Requests to the Service `notify` (port 80, target port 9000) fail. The Pod has no probes. Given the evidence below, which change fixes the problem?',
        code: plain(`$ kubectl get endpointslices -l kubernetes.io/service-name=notify
NAME           ADDRESSTYPE   PORTS   ENDPOINTS      AGE
notify-b4t9s   IPv4          9000    10.244.2.17    8m
$ kubectl exec deploy/notify -- wget -qO- http://localhost:9000/healthz
ok
$ kubectl exec deploy/checkout -- wget -qO- -T 3 http://10.244.2.17:9000/healthz
# fails: connection refused
$ kubectl logs deploy/notify
listening on 127.0.0.1:9000`),
        correct: 'Make the application listen on `0.0.0.0`: it accepts loopback connections only',
        wrong: [
          'Set `targetPort` to 80: the Service must forward to the port that clients dial',
          'Declare `containerPort: 9000` in the Pod template: undeclared ports are refused',
          'Correct the selector: the address in the EndpointSlice belongs to another Pod',
        ],
        why: 'The endpoint exists and its port 9000 is the port the process uses, so selector and `targetPort` are right. Inside the Pod the request succeeds through `localhost`, but the same port on the Pod IP refuses connections: the process is bound to `127.0.0.1` and accepts only traffic that originates in its own Pod. Service traffic arrives on the Pod IP, so the application must listen on all interfaces. A declared container port would not change that.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-services-without-selector',
    5,
    'Without a selector nobody writes the backends for you. How does a hand-written EndpointSlice say which Service it belongs to?',
    [
      {
        key: 'missing-label',
        question:
          'A database outside the cluster at `192.168.50.12` should be reachable in the cluster as `legacy-erp:5432`. Both objects below were created, but connections to the Service find no backend. Which change fixes it?',
        code: yaml(`apiVersion: v1
kind: Service
metadata:
  name: legacy-erp
spec:
  ports:
    - name: sql
      port: 5432
      targetPort: 5432
---
apiVersion: discovery.k8s.io/v1
kind: EndpointSlice
metadata:
  name: legacy-erp-1
addressType: IPv4
ports:
  - name: sql
    protocol: TCP
    port: 5432
endpoints:
  - addresses:
      - 192.168.50.12`),
        correct: 'Add the label `kubernetes.io/service-name: legacy-erp` to the EndpointSlice',
        wrong: [
          'Rename the EndpointSlice to `legacy-erp`: slices are matched to Services by name',
          'Add a selector to the Service that names the address `192.168.50.12`',
          'Make it `type: ExternalName` with `externalName: 192.168.50.12` and drop the slice',
        ],
        why: 'A Service without a selector gets no EndpointSlices from the control plane; you write them, and each one is linked to its Service by the label `kubernetes.io/service-name`. The slice here has no such label, so the Service has no backends. Matching by equal name was the rule of the deprecated Endpoints API, not of EndpointSlices. Selectors match Pod labels, never addresses, and `externalName` takes a DNS name: an IP address there is not treated as an address.',
      },
    ],
  ),
];

const ingressGateway: readonly QuestionSource[] = [
  ...scenarioFamily(
    'k8s-ingress-gateway-controller-required',
    1,
    'An Ingress is a description of routing stored in the API. Which kind of program has to read it before anything listens?',
    [
      {
        key: 'no-controller',
        question:
          'The Ingress below was created an hour ago, and requests for `wiki.example.test` still reach nothing. What is the reason?',
        code: plain(`$ kubectl get ingress
NAME   CLASS    HOSTS               ADDRESS   PORTS   AGE
wiki   <none>   wiki.example.test             80      61m
$ kubectl get ingressclass
No resources found
$ kubectl get pods --all-namespaces
# only the Pods of the wiki application and of the cluster's own system components are listed`),
        correct: 'No Ingress controller runs in the cluster, and an Ingress alone has no effect',
        wrong: [
          'kube-proxy has not yet copied the rules of the Ingress to the nodes',
          'The Ingress needs `type: LoadBalancer` in its spec to obtain an address',
          'The API server serves Ingress traffic itself once the Service has endpoints',
        ],
        why: 'An Ingress resource only declares how HTTP requests should be routed. A separate program, an Ingress controller, watches Ingress objects and configures a proxy or load balancer accordingly; Kubernetes does not start one by default. Without a controller nothing acts on the Ingress, which is why it has no address. kube-proxy implements Services, not Ingress, and `type` is a field of a Service.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-ingress-gateway-ingress-status',
    1,
    'One of the two APIs still receives new features. What is promised for the other one?',
    [
      {
        key: 'frozen',
        question:
          'A team that sets up a new cluster must decide in which API to write its HTTP routing, and finds manifests like the fragment below in older projects. Which statement describes the status of this API correctly?',
        code: yaml(`apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: storefront`),
        correct:
          'It is stable and stays available, but it is frozen; the Gateway API is recommended',
        wrong: [
          'It is deprecated and will be removed from Kubernetes in the next minor release',
          'It is the API under active development; the Gateway API is still an experiment',
          'It is another name for the Gateway API; both are served by the same built-in kind',
        ],
        why: 'Ingress (`networking.k8s.io/v1`) is generally available and the project has no plans to remove it, so existing manifests keep working. The API is frozen, though: it gets no new features. The Kubernetes project recommends the Gateway API, its successor, for new work; its main kinds (GatewayClass, Gateway, HTTPRoute) are stable. They are separate APIs with separate kinds, and the Gateway API is installed as custom resources.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-ingress-gateway-controller-status',
    2,
    'Software that is retired keeps running. What stops, and what does that mean for something that faces the internet?',
    [
      {
        key: 'retired-controller',
        question:
          'An audit in late 2026 runs the command below and finds the community Ingress NGINX controller (the `ingress-nginx` project). Which assessment is accurate?',
        code: plain(`$ kubectl get pods --all-namespaces --selector app.kubernetes.io/name=ingress-nginx
NAMESPACE       NAME                                        READY   STATUS    RESTARTS   AGE
ingress-nginx   ingress-nginx-controller-5d8c9f7b6d-kq2xw   1/1     Running   0          210d`),
        correct:
          'It keeps running, but the project is retired and gets no fixes; plan a move away from it',
        wrong: [
          'It stopped routing in March 2026, when the Ingress API was removed from Kubernetes',
          'It is the controller that Kubernetes installs and updates with every cluster',
          'It is replaced automatically by a Gateway controller at the next cluster upgrade',
        ],
        why: 'The Kubernetes project retired Ingress NGINX in March 2026: existing installations continue to function and the artifacts stay available, but there are no further releases, bug fixes or security updates. For a component that receives traffic from outside, that is a reason to migrate, to the Gateway API or to a maintained Ingress controller. The Ingress API itself was not removed, no controller is installed by default, and nothing migrates by itself.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-ingress-gateway-host-path',
    2,
    'Find the rule whose host equals the Host header first, then the path within that rule.',
    [
      {
        key: 'two-hosts',
        question:
          'A controller serves the Ingress below. Where is a request for `http://shop.example.test/api/orders/17` sent?',
        code: yaml(`apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: storefront
spec:
  ingressClassName: edge
  rules:
    - host: shop.example.test
      http:
        paths:
          - path: /api
            pathType: Prefix
            backend:
              service:
                name: shop-api
                port:
                  number: 8080
          - path: /
            pathType: Prefix
            backend:
              service:
                name: shop-web
                port:
                  number: 80
    - host: docs.example.test
      http:
        paths:
          - path: /
            pathType: Prefix
            backend:
              service:
                name: docs
                port:
                  number: 80`),
        correct: 'To the Service `shop-api` on port 8080',
        wrong: [
          'To the Service `shop-web` on port 80',
          'To the Service `docs` on port 80',
          'To the Service `shop-api` on port 80',
        ],
        why: 'The Host header selects the first rule. Within it two prefixes match the path `/api/orders/17`: `/api` and `/`. The longest matching path wins, so the request goes to the backend of `/api`, the Service `shop-api` on its port 8080. `shop-web` would receive paths that do not start with the element `/api`, and `docs` only serves the other host.',
      },
      {
        key: 'unknown-host',
        difficulty: 3,
        question:
          'A controller serves the Ingress below. Where is a request with the header `Host: admin.example.test` and the path `/` sent?',
        code: yaml(`apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: portal
spec:
  ingressClassName: edge
  defaultBackend:
    service:
      name: not-found-page
      port:
        number: 80
  rules:
    - host: portal.example.test
      http:
        paths:
          - path: /
            pathType: Prefix
            backend:
              service:
                name: portal-web
                port:
                  number: 80`),
        correct: 'To `not-found-page`: no rule matches the host, so the default backend is used',
        wrong: [
          'To `portal-web`: the path `/` with `Prefix` matches every request of any host',
          'To `portal-web`: the first rule of an Ingress is used when no host matches',
          'To no Service: a `defaultBackend` is used only when there are no rules at all',
        ],
        why: 'A rule with a `host` applies only to requests whose Host header matches it, so the rule for `portal.example.test` does not apply, whatever its paths say. Requests that match none of the rules are sent to `spec.defaultBackend` when the Ingress has one. Without it, the handling of such requests is left to the Ingress controller. An Ingress that has no rules at all sends everything to the default backend.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-ingress-gateway-path-prefix',
    3,
    '`Prefix` compares whole path elements between slashes, with case. Split each request path at `/` before you compare.',
    [
      {
        key: 'element-wise',
        question:
          'Which request paths are matched by the path entry below? Assume the host matches.',
        code: yaml(`paths:
  - path: /shop
    pathType: Prefix
    backend:
      service:
        name: shop-web
        port:
          number: 80`),
        right: ['`/shop/`', '`/shop/items/42`'],
        wrong: ['`/shopping`', '`/Shop`', '`/api/shop`', '`/`'],
        why: 'A `Prefix` path matches element by element, where elements are the parts between slashes, and it is case sensitive. `/shop/` and `/shop/items/42` begin with the element `shop`. `/shopping` starts with the same characters but its first element is `shopping`, so it does not match; `/Shop` differs in case; in `/api/shop` the first element is `api`; and `/` has no elements at all.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-ingress-gateway-path-exact',
    2,
    '`Exact` means the whole path, character for character. Does a trailing slash count as a character?',
    [
      {
        key: 'trailing-slash',
        question:
          'Given the paths below and a matching host, where is a request for `/login/` sent?',
        code: yaml(`paths:
  - path: /login
    pathType: Exact
    backend:
      service:
        name: auth
        port:
          number: 80
  - path: /
    pathType: Prefix
    backend:
      service:
        name: web
        port:
          number: 80`),
        correct: 'To `web`: `Exact` does not match with the extra slash, but the prefix `/` does',
        wrong: [
          'To `auth`: a trailing slash is ignored when an `Exact` path is compared',
          'To `auth`: `Exact` paths are always preferred to `Prefix` paths',
          'To neither: a request that fails an `Exact` path is not compared further',
        ],
        why: 'An `Exact` path must equal the request path completely, so `/login` matches `/login` but not `/login/`. The request is still compared with the other paths, and the prefix `/` matches every path, so `web` receives it. `Exact` is preferred over `Prefix` only when both match the request equally, which is not the case here.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-ingress-gateway-path-precedence',
    4,
    'When several paths match, length decides first. What breaks the tie between two matches of the same length?',
    [
      {
        key: 'longest',
        question:
          'All three paths below belong to the rule of the requested host. Where is a request for `/api/admin/users` sent?',
        code: yaml(`paths:
  - path: /
    pathType: Prefix
    backend:
      service:
        name: site
        port:
          number: 80
  - path: /api/admin
    pathType: Prefix
    backend:
      service:
        name: admin-api
        port:
          number: 8443
  - path: /api
    pathType: Prefix
    backend:
      service:
        name: public-api
        port:
          number: 8080`),
        correct: 'To `admin-api`: of the three matching paths, `/api/admin` is the longest',
        wrong: [
          'To `site`: the first matching path in the list is the one that is used',
          'To `public-api`: the last matching path in the list is the one that is used',
          'To all three in turn: requests are balanced across every matching backend',
        ],
        why: 'All three prefixes match `/api/admin/users`. The order of the entries in the manifest does not matter: precedence goes to the longest matching path, here `/api/admin`, so `admin-api` receives the request. `/api/reports` would go to `public-api` and `/about` to `site`. A request is always sent to the backend of exactly one path.',
      },
      {
        key: 'exact-over-prefix',
        question:
          'Both paths below belong to the rule of the requested host. Where are requests for `/status` and for `/status/db` sent?',
        code: yaml(`paths:
  - path: /status
    pathType: Prefix
    backend:
      service:
        name: status-page
        port:
          number: 80
  - path: /status
    pathType: Exact
    backend:
      service:
        name: health
        port:
          number: 8081`),
        correct: '`/status` to `health`, and `/status/db` to `status-page`',
        wrong: [
          '`/status` to `status-page`, and `/status/db` to `status-page`',
          '`/status` to `health`, and `/status/db` to `health`',
          '`/status` to `status-page`, and `/status/db` to no backend',
        ],
        why: 'For `/status` both entries match with the same length; in that case an `Exact` path takes precedence over a `Prefix` path, so `health` receives it, although it is listed second. `/status/db` is not equal to `/status`, so the `Exact` entry does not match, while the prefix `/status` matches the sub-path and sends it to `status-page`.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-ingress-gateway-wildcard-host',
    3,
    'The `*` in a host stands for exactly one DNS label. Count the labels in front of the fixed suffix.',
    [
      {
        key: 'single-label',
        question: 'Which requests are routed to the Service `cart` by the rule below?',
        code: yaml(`rules:
  - host: "*.shop.example.test"
    http:
      paths:
        - path: /cart
          pathType: Prefix
          backend:
            service:
              name: cart
              port:
                number: 80`),
        right: ['`eu.shop.example.test/cart`', '`us.shop.example.test/cart/items`'],
        wrong: [
          '`shop.example.test/cart`',
          '`beta.eu.shop.example.test/cart`',
          '`eu.shop.example.test/cartoon`',
          '`eu.shop.example.org/cart`',
        ],
        why: 'A wildcard host matches when the rest of the name is equal and the `*` covers exactly one DNS label. `eu` and `us` are single labels, so those hosts match, and their paths begin with the element `cart`. `shop.example.test` has no label for the wildcard, `beta.eu` is two labels, `/cartoon` is a different path element, and `example.org` is a different suffix.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-ingress-gateway-ingress-tls',
    3,
    'Where does the encrypted connection end, and which object holds the certificate and the key?',
    [
      {
        key: 'secret-and-termination',
        question: 'Which statements about the Ingress below are correct?',
        code: yaml(`apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: storefront
  namespace: shop
spec:
  ingressClassName: edge
  tls:
    - hosts:
        - shop.example.test
      secretName: shop-tls
  rules:
    - host: shop.example.test
      http:
        paths:
          - path: /
            pathType: Prefix
            backend:
              service:
                name: shop-web
                port:
                  number: 80`),
        right: [
          'The Secret `shop-tls` is of type `kubernetes.io/tls`, with the keys `tls.crt` and `tls.key`',
          'TLS ends at the Ingress controller; the traffic on to `shop-web` is plain HTTP',
        ],
        wrong: [
          'The certificate is mounted into the `shop-web` Pods, which decrypt the traffic',
          'The Secret holds the private key only; the certificate is issued by the API server',
          'The `tls` section makes the Service `shop-web` switch its port from 80 to 443',
          'The `tls` section may name any port; without one, the listener uses port 8443',
        ],
        why: 'The `tls` section names a Secret of type `kubernetes.io/tls`, which contains the certificate under `tls.crt` and the private key under `tls.key`, and the hosts it is for. The Ingress controller terminates TLS with it; from there to the Service and its Pods the request travels unencrypted. Ingress supports a single TLS port, 443, and has no field to choose another. The backend Service and its Pods are not changed.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-ingress-gateway-ingress-class',
    3,
    'Several controllers can run in one cluster. Which object stands for one of them, and how is a class chosen when the Ingress names none?',
    [
      {
        key: 'default-class',
        question:
          'The two classes below exist, each with a running controller. An Ingress without `ingressClassName` is then created. What happens to it?',
        code: yaml(`apiVersion: networking.k8s.io/v1
kind: IngressClass
metadata:
  name: edge
  annotations:
    ingressclass.kubernetes.io/is-default-class: "true"
spec:
  controller: example.com/edge-proxy
---
apiVersion: networking.k8s.io/v1
kind: IngressClass
metadata:
  name: internal
spec:
  controller: example.com/internal-proxy`),
        correct: 'It is given the class `edge`, so the controller of that class serves it',
        wrong: [
          'It is served by both controllers, because it excludes neither of them',
          'It is rejected, because `ingressClassName` is a required field of an Ingress',
          'It is given the class `internal`, the one that carries no annotation',
        ],
        why: 'An IngressClass names a controller in `spec.controller`. The annotation `ingressclass.kubernetes.io/is-default-class: "true"` marks one class as the default of the cluster, and an Ingress that is created without `ingressClassName` is assigned that class. The field is optional for that reason. To use the other controller, an Ingress sets `ingressClassName: internal` explicitly.',
      },
      {
        key: 'two-defaults',
        difficulty: 4,
        question:
          'Both classes below are marked as default. A developer applies an Ingress that has no `ingressClassName`. What happens, and what resolves it?',
        code: plain(`$ kubectl get ingressclass -o custom-columns='NAME:.metadata.name,DEFAULT:.metadata.annotations.ingressclass\\.kubernetes\\.io/is-default-class'
NAME       DEFAULT
edge       true
internal   true`),
        correct: 'The Ingress is refused; name a class in it, or leave only one class as default',
        wrong: [
          'The Ingress is created and served by the class that was created first',
          'The Ingress is created and served by both controllers at the same time',
          'The Ingress is created without a class and is ignored until a class is deleted',
        ],
        why: 'A cluster should have at most one default IngressClass. When more than one is marked as default, the admission step that fills in the class cannot choose, and it prevents the creation of Ingress objects that do not specify `ingressClassName`. Setting the field in the Ingress, or removing the annotation from all but one class, resolves it. Kubernetes never picks one of two defaults by age or lets both serve.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-ingress-gateway-annotations',
    2,
    'Which parts of this manifest are defined by the Ingress API, and which are read by one particular controller only?',
    [
      {
        key: 'not-portable',
        question:
          'The Ingress below gave uploads a longer timeout in the old cluster. In a new cluster with an Ingress controller from another vendor, routing works but the timeout is back to normal. Why?',
        code: yaml(`apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: uploads
  annotations:
    proxy.acme-edge.example/read-timeout: "300"
spec:
  ingressClassName: public
  rules:
    - host: uploads.example.test
      http:
        paths:
          - path: /
            pathType: Prefix
            backend:
              service:
                name: uploads
                port:
                  number: 80`),
        correct:
          'The annotation belongs to the old controller; another controller does not read it',
        wrong: [
          'Annotations are removed by the API server when an Ingress is applied again',
          'The timeout must be repeated in `spec.rules`, where the new controller reads it',
          'Timeouts are set by kube-proxy, which must be restarted to pick them up',
        ],
        why: 'The Ingress API covers hosts, paths, backends and TLS. Anything beyond that, such as timeouts, rewrites or header handling, is configured through annotations that each controller defines for itself, under its own prefix. Another controller ignores annotations it does not know, so the behavior is lost without any error. The spec has no timeout field, the API server keeps annotations, and kube-proxy does not process Ingress.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-ingress-gateway-gatewayclass',
    1,
    'The Gateway API has a resource that plays the part IngressClass plays for Ingress. What does it point at?',
    [
      {
        key: 'controller-name',
        question: 'What is the purpose of the resource below?',
        code: yaml(`apiVersion: gateway.networking.k8s.io/v1
kind: GatewayClass
metadata:
  name: edge
spec:
  controllerName: example.com/edge-gateway-controller`),
        correct: 'It names the controller that implements the Gateways which refer to this class',
        wrong: [
          'It opens a listener on the nodes that accepts traffic for all namespaces',
          'It routes the requests of one host name to the Services of an application',
          'It installs the controller `example.com/edge-gateway-controller` into the cluster',
        ],
        why: 'A GatewayClass describes a kind of Gateway and names, in `controllerName`, the controller that manages Gateways of that class; a Gateway refers to it with `gatewayClassName`. It is comparable to an IngressClass. Listeners are defined in a Gateway and routing rules in an HTTPRoute. The class does not install anything: the controller must already run, and it is usually the installation of the controller that creates the class.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-ingress-gateway-roles',
    2,
    'The Gateway API splits one concern over three kinds, each meant for a different role. Which kind sits closest to the application?',
    [
      {
        key: 'who-owns-what',
        question:
          'In the role model of the Gateway API, which of the three resources below is the one an application developer writes for their own application?',
        code: yaml(`kind: GatewayClass
metadata:
  name: edge
---
kind: Gateway
metadata:
  name: edge-gw
  namespace: infra
---
kind: HTTPRoute
metadata:
  name: storefront
  namespace: shop`),
        correct: 'The HTTPRoute, which attaches the routing rules of the application to a Gateway',
        wrong: [
          'The GatewayClass, which decides what kind of infrastructure serves the traffic',
          'The Gateway, which defines the ports, protocols and certificates that are exposed',
          'The Gateway and the GatewayClass, while cluster operators write the HTTPRoute',
        ],
        why: 'The Gateway API is role-oriented. An infrastructure provider offers GatewayClasses, a cluster operator creates Gateways with their listeners and decides which namespaces may attach routes, and an application developer writes HTTPRoutes that send requests for their host names and paths to their Services. With Ingress, all of that sits in one object that one person has to be allowed to edit.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-ingress-gateway-httproute-read',
    2,
    'Check the host name of the route, then find the rule whose match fits the path best, then read its backend.',
    [
      {
        key: 'path-prefix',
        question:
          'The route below is attached to a working Gateway. Where is a request for `http://shop.example.test/checkout/pay` sent?',
        code: yaml(`apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: storefront
  namespace: shop
spec:
  parentRefs:
    - name: edge-gw
  hostnames:
    - shop.example.test
  rules:
    - matches:
        - path:
            type: PathPrefix
            value: /checkout
      backendRefs:
        - name: checkout
          port: 8080
    - matches:
        - path:
            type: PathPrefix
            value: /
      backendRefs:
        - name: storefront
          port: 80`),
        correct: 'To the Service `checkout` on port 8080',
        wrong: [
          'To the Service `storefront` on port 80',
          'To the Service `edge-gw` on port 8080',
          'To both Services, with half of the requests each',
        ],
        why: 'The host name matches `hostnames`, and the path `/checkout/pay` matches both prefixes; the more specific, longer prefix `/checkout` wins, so its `backendRefs` entry receives the request: the Service `checkout`, port 8080. `edge-gw` in `parentRefs` is the Gateway the route attaches to, not a backend. Traffic is split only between several backends of the same rule.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-ingress-gateway-httproute-matches',
    3,
    'Conditions inside one entry of `matches` must all hold; separate entries are alternatives.',
    [
      {
        key: 'and-or',
        question: 'Which requests does the rule below send to the Service `preview`?',
        code: yaml(`rules:
  - matches:
      - path:
          type: PathPrefix
          value: /beta
        headers:
          - name: x-preview
            value: "1"
      - path:
          type: PathPrefix
          value: /labs
    backendRefs:
      - name: preview
        port: 8080`),
        right: [
          '`GET /beta/home` with the header `x-preview: 1`',
          '`GET /labs/tools` without an `x-preview` header',
        ],
        wrong: [
          '`GET /beta/home` without an `x-preview` header',
          '`GET /home` with the header `x-preview: 1`',
          '`GET /stable/labs` with the header `x-preview: 1`',
        ],
        why: 'The rule has two entries under `matches`, and a request needs to satisfy only one of them. Inside one entry all conditions apply together: the first requires the path prefix `/beta` and the header `x-preview: 1`, the second only the path prefix `/labs`. So `/beta/home` needs the header, `/labs/tools` does not, a header alone on `/home` is not enough, and `/stable/labs` does not begin with `/labs`.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-ingress-gateway-weights',
    3,
    'Weights are proportions, not percentages. Divide each weight by the sum of the weights in the rule.',
    [
      {
        key: 'three-to-one',
        question: 'Roughly which share of the requests does `cart-v2` receive?',
        code: yaml(`rules:
  - backendRefs:
      - name: cart-v1
        port: 8080
        weight: 3
      - name: cart-v2
        port: 8080
        weight: 1`),
        correct: 'About a quarter of the requests',
        wrong: [
          'About one percent of the requests',
          'About a third of the requests',
          'About half of the requests',
        ],
        why: 'The weights of the backends of one rule are relative: each backend receives its weight divided by the sum of all weights. Here the sum is 4, so `cart-v2` gets about 1/4 and `cart-v1` about 3/4. The numbers are not percentages, and they need not add up to 100. Traffic is split evenly only when the weights are equal or omitted.',
      },
      {
        key: 'zero-weight',
        difficulty: 4,
        question: 'A canary release ends with the rule below. How are requests distributed now?',
        code: yaml(`rules:
  - backendRefs:
      - name: cart-v1
        port: 8080
        weight: 0
      - name: cart-v2
        port: 8080`),
        correct:
          'All go to `cart-v2`: weight 0 receives nothing, and an omitted weight counts as 1',
        wrong: [
          'All go to `cart-v1`: a backend without a weight is not used for traffic',
          'They are split evenly: a weight of 0 means that the default share applies',
          'None are served: the route is invalid as long as one weight is missing',
        ],
        why: 'A backend with `weight: 0` stays in the route but receives no traffic. When `weight` is omitted it defaults to 1, so the sum of the weights is 1 and `cart-v2` gets all of it. Keeping the old backend at weight 0 is a way to finish a rollout while leaving an easy path back: restoring a weight on `cart-v1` shifts traffic again.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-ingress-gateway-filters',
    3,
    'A match decides whether a rule applies. What does a filter do to a request that the rule already matched?',
    [
      {
        key: 'request-header-modifier',
        question: 'What happens to a request for `/orders/7` under the rule below?',
        code: yaml(`rules:
  - matches:
      - path:
          type: PathPrefix
          value: /orders
    filters:
      - type: RequestHeaderModifier
        requestHeaderModifier:
          add:
            - name: x-tenant
              value: shop
    backendRefs:
      - name: orders
        port: 8080`),
        correct: 'It is forwarded to `orders` with the additional request header `x-tenant: shop`',
        wrong: [
          'It is forwarded to `orders` only if it already carries the header `x-tenant: shop`',
          'It is forwarded unchanged, and `x-tenant: shop` is added to the response instead',
          'It is answered with a redirect to the host name `shop` and never reaches `orders`',
        ],
        why: 'Filters process requests that a rule matched. `RequestHeaderModifier` changes the request headers before the request is forwarded, here by adding `x-tenant: shop`, and the backend `orders` receives the modified request. Requiring a header would be a `headers` entry under `matches`. Response headers and redirects have their own filter types (`ResponseHeaderModifier`, `RequestRedirect`). With Ingress, such behavior needs controller-specific annotations.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-ingress-gateway-listener-tls',
    3,
    'Find the object that mentions the certificate. Which role owns that object?',
    [
      {
        key: 'where-tls-lives',
        question:
          'An HTTPRoute for `shop.example.test` is attached to the listener below. Where is TLS for that host configured and terminated?',
        code: yaml(`apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata:
  name: edge-gw
  namespace: infra
spec:
  gatewayClassName: edge
  listeners:
    - name: https
      protocol: HTTPS
      port: 443
      hostname: shop.example.test
      tls:
        mode: Terminate
        certificateRefs:
          - kind: Secret
            name: shop-cert`),
        correct:
          'At the Gateway listener, with the Secret `shop-cert`; the route has no TLS settings',
        wrong: [
          'In the HTTPRoute, which must repeat the Secret `shop-cert` in each of its rules',
          'In the backend Pods, which receive the Secret `shop-cert` from the Gateway',
          'In the GatewayClass, which holds the certificates of all Gateways of the class',
        ],
        why: 'In the Gateway API, TLS for incoming traffic is part of a Gateway listener: the protocol `HTTPS`, the port and `tls.certificateRefs`, which points at a Secret with the certificate and key. With `mode: Terminate` (the default) the Gateway ends the TLS connection, and attached HTTPRoutes describe only HTTP routing. That keeps certificates with the operator who owns the Gateway, while application developers own the routes.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-ingress-gateway-install',
    2,
    'The API server rejects kinds it has never heard of. How do the kinds of the Gateway API get into a cluster?',
    [
      {
        key: 'crds-missing',
        question: 'The manifest in `gateway.yaml` is valid. Why does the command below fail?',
        code: plain(`$ kubectl apply -f gateway.yaml
# fails: kubectl reports that there are no matches for kind "Gateway"
# in version "gateway.networking.k8s.io/v1"`),
        correct: 'The Gateway API custom resource definitions are not installed in this cluster',
        wrong: [
          'The kind was renamed to `Ingress` in the version of the API that is in use',
          'The namespace of the Gateway has no label that permits Gateway objects',
          'The Gateway refers to a GatewayClass that has not been created yet',
        ],
        why: 'The Gateway API is not built into the API server. Its kinds are custom resources: until the CustomResourceDefinitions of the project are installed, the API server does not know the kind `Gateway`, and kubectl cannot map the manifest to a resource. Installing the CRDs (or an implementation that ships them) fixes the error. A missing GatewayClass would not make the kind unknown.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-ingress-gateway-no-implementation',
    3,
    'Definitions make objects storable. What is still needed before an object changes how traffic flows?',
    [
      {
        key: 'crds-only',
        question:
          'Only the CRDs of the Gateway API were installed, and then a Gateway with `gatewayClassName: edge` and an HTTPRoute were applied without errors. Requests still reach nothing. Which statements are correct?',
        code: plain(`$ kubectl get crd | grep gateway.networking.k8s.io
# the definitions for gatewayclasses, gateways, httproutes and others are listed
$ kubectl get gatewayclass
No resources found
$ kubectl get gateway -n infra
# the Gateway edge-gw is listed without an address`),
        right: [
          'The objects are stored, but no controller acts on them, so nothing serves traffic',
          'A Gateway API implementation is needed: a controller, with a GatewayClass for it',
        ],
        wrong: [
          'kube-proxy implements Gateways as soon as the definitions have been installed',
          'The definitions contain a default controller that starts with the first Gateway',
          'The HTTPRoute works on its own, because the API server routes HTTP requests',
          'The Gateway only lacks a Service of type `ClusterIP` with the same name',
        ],
        why: 'CRDs only teach the API server to store Gateway API objects. As with Ingress, a controller must watch them and configure real infrastructure: a Gateway API implementation, which comes with a controller and a GatewayClass that names it. Here no GatewayClass exists, so the class `edge` refers to nothing and the Gateway never receives an address. kube-proxy and the API server do not route HTTP for Gateways.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-ingress-gateway-comparison',
    3,
    'Think of what Ingress needs annotations for, and of who has to edit one shared Ingress object.',
    [
      {
        key: 'versus-ingress',
        question:
          'The fragment below is from an HTTPRoute. Which statements compare the Gateway API with Ingress correctly?',
        code: yaml(`rules:
  - matches:
      - headers:
          - name: x-canary
            value: "true"
    backendRefs:
      - name: search-v2
        port: 8080
  - backendRefs:
      - name: search-v1
        port: 8080
        weight: 95
      - name: search-v2
        port: 8080
        weight: 5`),
        right: [
          'Header matching and weighted backends are fields of the API; with Ingress they need annotations',
          'Listeners and routes are separate objects, so operators and developers can own them separately',
        ],
        wrong: [
          'The Gateway API is built into every API server, whereas Ingress is installed as CRDs',
          'An HTTPRoute works without a controller, whereas an Ingress needs one',
          'The Gateway API reuses the kind `Ingress` and adds further optional fields to it',
          'Ingress was removed from Kubernetes when the Gateway API became stable',
        ],
        why: 'The Gateway API is more expressive than Ingress: matching on headers and splitting traffic by weight are part of HTTPRoute, while Ingress controllers offer such features only through their own annotations. It is also role-oriented, with the Gateway (listeners, TLS) separated from the routes of applications. It is the reverse of the first wrong statement: Ingress is built in and the Gateway API is installed as CRDs. Both need a controller, they share no kind, and Ingress remains available.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-ingress-gateway-allowed-routes',
    4,
    'A route asks to attach; the listener decides whether to accept. From which namespaces does a listener accept routes when it says nothing?',
    [
      {
        key: 'default-same',
        question:
          'The HTTPRoute below is never served by the Gateway. Which change makes the attachment work?',
        code: yaml(`apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata:
  name: edge-gw
  namespace: infra
spec:
  gatewayClassName: edge
  listeners:
    - name: http
      protocol: HTTP
      port: 80
---
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: storefront
  namespace: shop
spec:
  parentRefs:
    - name: edge-gw
      namespace: infra
  rules:
    - backendRefs:
        - name: storefront
          port: 80`),
        correct: 'Set `allowedRoutes.namespaces.from` on the listener to `All` or to a `Selector`',
        wrong: [
          'Create a ReferenceGrant in `infra` that lets HTTPRoutes of `shop` use the Gateway',
          'Remove `namespace` from `parentRefs`, since a route may name only local Gateways',
          'Add `gatewayClassName: edge` to the HTTPRoute, so that the two objects are linked',
        ],
        why: 'Attaching a route takes agreement from both sides. The route names the Gateway in `parentRefs`, including its namespace, which is correct here. The listener must also accept the route, and by default (`from: Same`) it accepts only routes from the namespace of the Gateway. `allowedRoutes.namespaces.from: All`, or `Selector` with a namespace label selector, opens it to `shop`. ReferenceGrant is not used for this direction; it covers references such as a route to a Service in another namespace.',
      },
      {
        key: 'selector-label',
        difficulty: 5,
        question:
          'The routes `storefront` (namespace `shop`) and `articles` (namespace `blog`) both name `edge-gw` in `infra` as their parent, and both carry the label `edge-access: "true"`. Only `storefront` is served. Which change makes `articles` work as well?',
        code: plain(`# Gateway edge-gw in namespace infra (listener fragment)
allowedRoutes:
  namespaces:
    from: Selector
    selector:
      matchLabels:
        edge-access: "true"

$ kubectl get namespaces shop blog --show-labels
NAME   STATUS   AGE   LABELS
shop   Active   90d   edge-access=true,kubernetes.io/metadata.name=shop
blog   Active   12d   kubernetes.io/metadata.name=blog`),
        correct: 'Label the namespace `blog` with `edge-access=true`',
        wrong: [
          'Rename the label on the route `articles` to `allowedRoutes: "true"`',
          'Create a ReferenceGrant in `blog` that names the Gateway `edge-gw`',
          'Change the listener to `from: Same`, which admits every labeled route',
        ],
        why: 'With `from: Selector`, the selector is applied to namespaces: routes may attach from namespaces whose labels match it. `shop` has `edge-access=true`; `blog` does not, so its routes are not accepted, whatever labels the routes themselves carry. Labeling the namespace `blog` admits them. A ReferenceGrant does not govern route attachment, and `from: Same` would restrict the listener to routes in `infra`, which shuts out both.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-ingress-gateway-reference-grant',
    4,
    'A reference that crosses a namespace boundary needs the consent of the namespace that is referred to. Where must that consent be stored?',
    [
      {
        key: 'cross-namespace-backend',
        question:
          'The route below is attached to its Gateway, but requests for `/ledger` are not delivered to the Service `ledger`, which exists in the namespace `finance`. What is missing?',
        code: yaml(`apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: portal
  namespace: web
spec:
  parentRefs:
    - name: edge-gw
  rules:
    - matches:
        - path:
            type: PathPrefix
            value: /ledger
      backendRefs:
        - name: ledger
          namespace: finance
          port: 8080`),
        correct: 'A ReferenceGrant in `finance` that lets HTTPRoutes of `web` refer to Services',
        wrong: [
          'A ReferenceGrant in `web` that lets HTTPRoutes of `web` refer to Services',
          'An `allowedRoutes` entry on the Gateway listener that names the namespace `finance`',
          'Nothing in the manifests: `backendRefs` may name a Service in any namespace',
        ],
        why: 'A route may refer to a backend in another namespace only if that namespace agrees. The agreement is a ReferenceGrant created in the namespace of the target, here `finance`, which lists who may refer (`from`: HTTPRoutes in `web`) and to what (`to`: Services). Without it the cross-namespace reference is invalid. A grant in `web` would be written by the wrong owner, and `allowedRoutes` only governs which routes may attach to a listener.',
      },
      {
        key: 'grant-from-namespace',
        difficulty: 5,
        question:
          'An HTTPRoute in the namespace `web` has a `backendRefs` entry for the Service `ledger` in the namespace `finance`. The grant below was created to permit it, but the reference is still not allowed. Which change fixes the grant?',
        code: yaml(`apiVersion: gateway.networking.k8s.io/v1
kind: ReferenceGrant
metadata:
  name: allow-portal
  namespace: finance
spec:
  from:
    - group: gateway.networking.k8s.io
      kind: HTTPRoute
      namespace: finance
  to:
    - group: ""
      kind: Service`),
        correct: 'Set `from.namespace` to `web`: `from` describes where the referring route lives',
        wrong: [
          'Move the grant to the namespace `web`: a grant is stored next to the route that uses it',
          'Set `to.kind` to `HTTPRoute`: `to` describes the object that makes the reference',
          'Set `to.group` to `gateway.networking.k8s.io`: Services are in that group for routes',
        ],
        why: 'A ReferenceGrant lives in the namespace of the objects that are referred to (`finance`, correct here) and its `to` names their kind: Services of the core group, written as `group: ""`. Its `from` must describe the referrer: kind HTTPRoute in the namespace `web`. This grant names `finance` as the source namespace, so it only covers references that never needed a grant. Moving it to `web` would let the referring side grant itself access, which the design prevents.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-ingress-gateway-cross-namespace',
    5,
    'Follow each arrow that leaves a namespace: route to Gateway, and route to Service. Each crossing has its own mechanism.',
    [
      {
        key: 'two-handshakes',
        question:
          'The Gateway `edge-gw` in `infra` has one listener without `allowedRoutes`. No ReferenceGrant exists anywhere. Which changes are required before the route below delivers requests to the Service `pay` in the namespace `payments`?',
        code: yaml(`apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: checkout
  namespace: shop
spec:
  parentRefs:
    - name: edge-gw
      namespace: infra
  hostnames:
    - shop.example.test
  rules:
    - matches:
        - path:
            type: PathPrefix
            value: /pay
      backendRefs:
        - name: pay
          namespace: payments
          port: 8443`),
        right: [
          'The listener of `edge-gw` must allow routes from the namespace `shop` with `allowedRoutes`',
          'A ReferenceGrant in `payments` must allow HTTPRoutes of `shop` to refer to Services',
        ],
        wrong: [
          'A ReferenceGrant in `infra` must allow HTTPRoutes of `shop` to refer to Gateways',
          'A ReferenceGrant in `shop` must allow Services of `payments` to receive its requests',
          'The listener of `edge-gw` must allow routes from the namespace `payments` as well',
          'A second Gateway must be created in `payments`, because backends need a local Gateway',
        ],
        why: 'The route crosses two namespace boundaries, and each has its own handshake. Attaching to a Gateway in another namespace is accepted by the listener through `allowedRoutes`; the default admits only routes from `infra`. Referring to a Service in another namespace is accepted by a ReferenceGrant in the namespace of that Service, `payments`. The route lives in `shop`, so `payments` never needs to attach routes, and grants are neither used for `parentRefs` nor written on the referring side.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-ingress-gateway-route-hostnames',
    4,
    'A listener may restrict host names, and so may a route. What must the two sets have in common?',
    [
      {
        key: 'no-intersection',
        question:
          'The route below is in the same namespace as the Gateway and names it in `parentRefs`. What is the result?',
        code: yaml(`# Gateway edge-gw (listener fragment)
listeners:
  - name: http
    protocol: HTTP
    port: 80
    hostname: "*.shop.example.test"
---
# HTTPRoute billing (fragment)
parentRefs:
  - name: edge-gw
hostnames:
  - pay.example.test
rules:
  - backendRefs:
      - name: billing
        port: 8080`),
        correct: 'The listener does not accept the route: the two share no host name',
        wrong: [
          'The route serves `pay.example.test`: the host name of a route replaces that of the listener',
          'The route serves every host under `shop.example.test`: its own host names are ignored',
          'The route serves both sets of names: host names of listener and route are added up',
        ],
        why: 'When a listener and a route both specify host names, the route can attach only if they have at least one name in common, and it then serves the names in that intersection. `pay.example.test` does not match `*.shop.example.test`, so nothing is shared and the route is not accepted by the listener. A route with `eu.shop.example.test`, or with no `hostnames` at all, would attach.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-ingress-gateway-migration',
    4,
    'An Ingress bundles an entry point and routing rules in one object. Into which two Gateway API kinds do those parts go?',
    [
      {
        key: 'ingress-to-gateway',
        question:
          'The Ingress below must be expressed with the Gateway API, for a controller whose GatewayClass is named `edge`. Which set of objects describes the same routing?',
        code: yaml(`apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: storefront
  namespace: shop
spec:
  ingressClassName: edge
  rules:
    - host: shop.example.test
      http:
        paths:
          - path: /api
            pathType: Prefix
            backend:
              service:
                name: shop-api
                port:
                  number: 8080`),
        correct:
          'A Gateway of class `edge` with an HTTP listener, and an HTTPRoute with the host, a `PathPrefix` match and `backendRefs`',
        wrong: [
          'An HTTPRoute alone that sets `gatewayClassName: edge`, the host, a `PathPrefix` match and `backendRefs`',
          'A Gateway of class `edge` whose listener lists the path `/api` and the Service, without a route object',
          'A GatewayClass `edge` that carries the host, and a Gateway whose `backendRefs` name the Service',
        ],
        why: 'The Gateway API does not contain the kind Ingress, so an Ingress is converted once. Its entry point becomes a Gateway that refers to the class with `gatewayClassName` and defines a listener (protocol HTTP, port 80). Its rules become an HTTPRoute that attaches to the Gateway with `parentRefs` and carries `hostnames`, a `PathPrefix` match for `/api` and a `backendRefs` entry for `shop-api` on port 8080. Listeners hold no paths or backends, and routes hold no class.',
      },
    ],
  ),
];

const networkPolicies: readonly QuestionSource[] = [
  ...scenarioFamily(
    'k8s-network-policies-default-allow',
    1,
    'What applies to a Pod that no NetworkPolicy selects: everything allowed, or everything denied?',
    [
      {
        key: 'no-policies',
        question:
          'The namespace `shop` contains the Pods `web` and `db`, and the cluster has no NetworkPolicy in any namespace. Can `web` open a connection to port 5432 of `db`?',
        code: plain(`$ kubectl get networkpolicy -n shop
No resources found in shop namespace.`),
        correct: 'Yes: a Pod that no policy selects accepts and opens all connections',
        wrong: [
          'No: traffic between Pods is denied until a policy allows it',
          'No: only Pods that belong to the same Deployment may talk to each other',
          'Yes, but only through a Service; direct Pod addresses are blocked',
        ],
        why: 'By default Pods are not isolated: with no NetworkPolicy selecting a Pod, all incoming and all outgoing connections of that Pod are allowed, from and to any namespace. Restrictions exist only where a policy selects a Pod. NetworkPolicies also work on Pod traffic as such; they make no difference between a connection to a Service and a connection to a Pod address.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-network-policies-pod-selector',
    1,
    '`spec.podSelector` answers one question: which Pods is this policy about? The rules further down answer a different one.',
    [
      {
        key: 'subject',
        question:
          'To which Pods does the policy below apply, that is, whose traffic does it restrict?',
        code: yaml(`apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: db-access
  namespace: shop
spec:
  podSelector:
    matchLabels:
      role: db
  policyTypes:
    - Ingress
  ingress:
    - from:
        - podSelector:
            matchLabels:
              role: frontend`),
        correct: 'Pods labeled `role=db` in the namespace `shop`',
        wrong: [
          'Pods labeled `role=frontend` in the namespace `shop`',
          'Pods labeled `role=db` in every namespace of the cluster',
          'Every Pod in the namespace `shop`, whatever its labels',
        ],
        why: 'The `podSelector` directly under `spec` selects the Pods the policy applies to, always within the namespace of the policy: here the Pods labeled `role=db` in `shop`. They become isolated for ingress. The selector under `ingress.from` describes the allowed sources, the `role=frontend` Pods, which are not restricted by this policy themselves.',
      },
      {
        key: 'empty-selector',
        difficulty: 2,
        question: 'To which Pods does the policy below apply?',
        code: yaml(`apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: lockdown
  namespace: shop
spec:
  podSelector: {}
  policyTypes:
    - Ingress`),
        correct: 'To every Pod in the namespace `shop`',
        wrong: [
          'To no Pod, because an empty selector matches nothing',
          'To every Pod in the cluster, in all namespaces',
          'To the Pods in `shop` that have no labels at all',
        ],
        why: 'An empty `podSelector` selects all Pods in the namespace of the policy, with or without labels. It does not reach beyond that namespace: a NetworkPolicy is a namespaced object and only ever applies to Pods of its own namespace. This is the form that default policies for a whole namespace use.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-network-policies-default-deny-ingress',
    2,
    'The policy selects Pods for the ingress direction and lists no allowed source. What is left, and what is untouched?',
    [
      {
        key: 'effect',
        question:
          'What is the effect of the policy below, when it is the only policy in the cluster?',
        code: yaml(`apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: default-deny-ingress
  namespace: shop
spec:
  podSelector: {}
  policyTypes:
    - Ingress`),
        correct:
          'The Pods in `shop` accept no incoming connections; their outgoing ones are not restricted',
        wrong: [
          'The Pods in `shop` can neither accept incoming nor open outgoing connections',
          'Nothing changes, because a policy that contains no rules is ignored',
          'Only connections from other namespaces are blocked; Pods in `shop` still reach each other',
        ],
        why: 'The policy selects every Pod in `shop` and lists `Ingress` in `policyTypes`, which isolates those Pods for incoming traffic. Since it has no `ingress` rules, nothing is allowed in, not even from Pods of the same namespace. `Egress` is not listed, so the Pods stay unrestricted for the connections they open themselves. A policy without rules is exactly how a default deny is written.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-network-policies-deny-ingress-connections',
    3,
    'For each connection ask two things: is the destination isolated for ingress, and is the source isolated for egress?',
    [
      {
        key: 'which-still-work',
        question:
          'The policy below is the only policy in the cluster. The namespace `shop` holds the Pods `web` and `db`; the namespace `tools` holds the Pod `report`. Which new connections succeed?',
        code: yaml(`apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: default-deny-ingress
  namespace: shop
spec:
  podSelector: {}
  policyTypes:
    - Ingress`),
        right: [
          'From `web` in `shop` to `report` in `tools`',
          'From `db` in `shop` to a server outside the cluster',
        ],
        wrong: [
          'From `web` in `shop` to `db` in `shop`',
          'From `report` in `tools` to `web` in `shop`',
          'From `db` in `shop` to `web` in `shop`',
        ],
        why: 'Only the Pods in `shop` are isolated, and only for ingress. Connections that end at `web` or `db` are therefore denied, whether they start in `shop` or in `tools`. Connections that start at `web` or `db` and end elsewhere are fine: the sources are not isolated for egress, and `report` and the external server are not selected by any policy. The answers to those connections come back, because replies on an allowed connection are allowed.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-network-policies-ingress-from',
    2,
    'A rule names sources and ports. A connection is allowed by the rule only if it fits both parts.',
    [
      {
        key: 'allowed-source',
        question:
          'The policy below is the only policy in the namespace `shop`. Which connection to a `role=db` Pod succeeds?',
        code: yaml(`apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: db-from-frontend
  namespace: shop
spec:
  podSelector:
    matchLabels:
      role: db
  policyTypes:
    - Ingress
  ingress:
    - from:
        - podSelector:
            matchLabels:
              role: frontend
      ports:
        - protocol: TCP
          port: 5432`),
        correct: 'From a `role=frontend` Pod in `shop` to TCP port 5432',
        wrong: [
          'From a `role=worker` Pod in `shop` to TCP port 5432',
          'From another `role=db` Pod in `shop` to TCP port 5432',
          'From a `role=frontend` Pod in `shop` to TCP port 9187',
        ],
        why: 'The `role=db` Pods are isolated for ingress, and the single rule allows connections that come from Pods labeled `role=frontend` in the same namespace and go to TCP port 5432. A source with another label is not allowed, and that includes other database Pods, since the rule does not name them. A connection from an allowed source to a port that the rule does not list is denied as well.',
      },
      {
        key: 'port-not-listed',
        difficulty: 3,
        question:
          'With the policy below in place, a monitoring agent that runs in a `role=frontend` Pod in `shop` cannot scrape the metrics port 9187 of the database Pods. Which change allows exactly that, and nothing more?',
        code: yaml(`# namespace shop
spec:
  podSelector:
    matchLabels:
      role: db
  policyTypes:
    - Ingress
  ingress:
    - from:
        - podSelector:
            matchLabels:
              role: frontend
      ports:
        - protocol: TCP
          port: 5432`),
        correct: 'Add an entry for TCP port 9187 to the `ports` list of the rule',
        wrong: [
          'Remove the `ports` list from the rule, so that the rule covers port 9187',
          'Add `Egress` to `policyTypes`, so that the answer can leave the database Pods',
          'Add the label `role: db` to the Pod of the agent, so that it is selected too',
        ],
        why: 'The rule allows the source but only on port 5432; other ports of the database Pods stay closed to it. Listing 9187 as a second entry under `ports` opens that port for the same sources. Removing `ports` would work but allows every port, which is more than asked. Replies need no egress rule, and adding `Egress` would even isolate the database Pods further. Being selected by the policy does not make a Pod an allowed source.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-network-policies-selectors-combined',
    3,
    'Look at the dashes under `from`. Are the two selectors parts of one list element, or two elements?',
    [
      {
        key: 'one-element',
        question:
          'The policy fragment below belongs to a policy in the namespace `shop`. Which source may connect to the selected Pods?',
        code: yaml(`ingress:
  - from:
      - namespaceSelector:
          matchLabels:
            team: ops
        podSelector:
          matchLabels:
            role: client`),
        correct: 'A `role=client` Pod in a namespace that is labeled `team=ops`',
        wrong: [
          'Any Pod in a namespace that is labeled `team=ops`',
          'A `role=client` Pod in `shop`, which is not labeled `team=ops`',
          'A Pod that carries both labels, `team=ops` and `role=client`, in any namespace',
        ],
        why: 'The `from` list has a single element that contains both a `namespaceSelector` and a `podSelector`. In that form both conditions must hold: the Pod must be labeled `role=client` and must live in a namespace labeled `team=ops`. The namespace label is checked on the Namespace object, not on the Pod. A `role=client` Pod in `shop` does not qualify, because `shop` lacks the label.',
      },
      {
        key: 'stray-dash',
        difficulty: 4,
        question:
          'The author of the fragment below wanted to admit only `role=client` Pods from namespaces labeled `team=ops`. A test shows that a Pod without any labels in such a namespace can connect too. Which correction gives the intended result?',
        code: yaml(`ingress:
  - from:
      - namespaceSelector:
          matchLabels:
            team: ops
      - podSelector:
          matchLabels:
            role: client`),
        correct: 'Remove the dash before `podSelector`, so that both selectors form one element',
        wrong: [
          'Swap the two elements, because the element that is listed first takes precedence',
          'Move `podSelector` into a second rule under `ingress`, so that both rules must match',
          'Add `policyTypes: [Ingress, Egress]`, so that both selectors are evaluated together',
        ],
        why: 'Each dash under `from` starts a separate source, and a connection is allowed if it matches any of them. As written, the first element admits every Pod in namespaces labeled `team=ops`, and the second admits `role=client` Pods of the policy namespace. Putting `podSelector` in the same element as `namespaceSelector` requires both at once. Order has no meaning, and separate rules are alternatives as well, never a conjunction.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-network-policies-selectors-separate',
    4,
    'Two elements under `from` are alternatives. For each one, ask in which namespaces it looks for Pods.',
    [
      {
        key: 'two-elements',
        question:
          'The fragment below belongs to a policy in the namespace `shop`, which is not labeled `team=ops`. Which sources may connect to the selected Pods?',
        code: yaml(`ingress:
  - from:
      - namespaceSelector:
          matchLabels:
            team: ops
      - podSelector:
          matchLabels:
            role: client`),
        right: [
          'A Pod without labels in a namespace that is labeled `team=ops`',
          'A `role=client` Pod in the namespace `shop`',
        ],
        wrong: [
          'A `role=client` Pod in a namespace other than `shop` that has no `team` label',
          'A Pod without labels in the namespace `shop`',
          'A Pod labeled `team=ops` in a namespace that has no `team` label',
        ],
        why: 'The two elements are independent sources. The `namespaceSelector` on its own admits all Pods of every namespace labeled `team=ops`, whatever the Pod labels are. The `podSelector` on its own admits Pods labeled `role=client`, but only in the namespace of the policy, `shop`. A `role=client` Pod elsewhere matches neither element, an unlabeled Pod in `shop` matches neither, and a label on a Pod never satisfies a namespace selector.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-network-policies-namespace-by-name',
    3,
    'A policy has no field for a namespace name. Which label does every namespace carry automatically?',
    [
      {
        key: 'metadata-name',
        question:
          'The fragment below belongs to a policy in the namespace `shop`. Which sources does it admit?',
        code: yaml(`ingress:
  - from:
      - namespaceSelector:
          matchLabels:
            kubernetes.io/metadata.name: monitoring`),
        correct: 'Every Pod in the namespace named `monitoring`',
        wrong: [
          'Every Pod in `shop` that carries the label `kubernetes.io/metadata.name=monitoring`',
          'Every Pod whose own name is `monitoring`, in any namespace',
          'No Pod, until an administrator adds that label to a namespace by hand',
        ],
        why: 'NetworkPolicy rules select namespaces by label only. The control plane puts the immutable label `kubernetes.io/metadata.name` on every namespace, with the name of the namespace as its value, so this selector means "the namespace named `monitoring`". With no `podSelector` beside it, all Pods of that namespace are admitted. The label is looked up on namespaces, not on Pods, and nobody has to add it.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-network-policies-pod-selector-scope',
    3,
    'A `podSelector` inside a rule, with no `namespaceSelector` next to it: in which namespace does it look for Pods?',
    [
      {
        key: 'other-namespace',
        question:
          'The policy below is in the namespace `shop`. A Pod labeled `role=frontend` in the namespace `staging` tries to connect to port 5432 of a `role=db` Pod in `shop`. What happens?',
        code: yaml(`apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: db-from-frontend
  namespace: shop
spec:
  podSelector:
    matchLabels:
      role: db
  policyTypes:
    - Ingress
  ingress:
    - from:
        - podSelector:
            matchLabels:
              role: frontend
      ports:
        - protocol: TCP
          port: 5432`),
        correct:
          'It is denied: a lone `podSelector` in a rule matches Pods of the policy namespace only',
        wrong: [
          'It is allowed: a `podSelector` in a rule matches Pods with that label in all namespaces',
          'It is allowed: policies of `shop` do not apply to traffic that comes from other namespaces',
          'It is denied: connections between two namespaces always need a policy in both of them',
        ],
        why: 'A `podSelector` under `from` without a `namespaceSelector` selects Pods in the same namespace as the NetworkPolicy. The frontend Pod in `staging` has the right label but the wrong namespace, so no rule admits it and the isolated database Pod refuses the connection. To admit it, the element needs a `namespaceSelector` for `staging` together with the `podSelector`. Policies apply to traffic from anywhere.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-network-policies-ipblock',
    3,
    'An `ipBlock` allows a range and may cut holes into it. Check each address against the range first, then against the exception.',
    [
      {
        key: 'except',
        question:
          'The rule below belongs to a policy that isolates its Pods for ingress. Clients outside the cluster connect to TCP port 443. Which source addresses are allowed?',
        code: yaml(`ingress:
  - from:
      - ipBlock:
          cidr: 10.20.0.0/16
          except:
            - 10.20.5.0/24
    ports:
      - protocol: TCP
        port: 443`),
        right: ['`10.20.1.15`', '`10.20.200.7`'],
        wrong: ['`10.20.5.9`', '`10.21.0.4`', '`192.168.20.5`'],
        why: 'An `ipBlock` admits the addresses inside `cidr` apart from the ranges listed under `except`. `10.20.0.0/16` covers every address that starts with `10.20.`, so `10.20.1.15` and `10.20.200.7` are allowed. `10.20.5.9` lies in the excepted range `10.20.5.0/24`. `10.21.0.4` and `192.168.20.5` are outside the block altogether. IP blocks are meant for addresses outside the cluster, since Pod addresses change.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-network-policies-policy-types',
    3,
    'Isolation is decided per direction. Which directions does this policy cover, stated or by default?',
    [
      {
        key: 'omitted',
        question:
          'The policy below has no `policyTypes` field and is the only policy in the namespace. Which outgoing connections may the `app=api` Pods open?',
        code: yaml(`apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: api-in
  namespace: shop
spec:
  podSelector:
    matchLabels:
      app: api
  ingress:
    - from:
        - podSelector:
            matchLabels:
              app: web`),
        correct: 'Any: the policy counts as an ingress policy only, so egress is not restricted',
        wrong: [
          'None: a policy without `policyTypes` isolates its Pods in both directions',
          'Only connections to `app=web` Pods: the rule is applied in both directions',
          'Only replies: a policy that has ingress rules closes all egress by default',
        ],
        why: 'When `policyTypes` is omitted, `Ingress` is always assumed, and `Egress` is added only if the policy contains egress rules. This policy has none, so it isolates the `app=api` Pods for ingress alone and leaves their outgoing connections unrestricted. Rules are never mirrored into the other direction. Writing `policyTypes` explicitly avoids having to remember the defaulting.',
      },
      {
        key: 'egress-listed-without-rules',
        difficulty: 4,
        question:
          'After the policy below is applied, the `app=api` Pods still receive requests from `app=web` Pods, but every call they make themselves fails, including DNS lookups. Why?',
        code: yaml(`apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: api-in
  namespace: shop
spec:
  podSelector:
    matchLabels:
      app: api
  policyTypes:
    - Ingress
    - Egress
  ingress:
    - from:
        - podSelector:
            matchLabels:
              app: web`),
        correct:
          '`Egress` is listed but no egress rule exists, so all outgoing connections are denied',
        wrong: [
          'The ingress rule has no `ports`, which closes every port for outgoing connections',
          'A policy with both types applies its `from` list to outgoing connections as well',
          'The `app=web` Pods need an egress policy before the `app=api` Pods can call anything',
        ],
        why: 'Listing `Egress` in `policyTypes` isolates the selected Pods for outgoing traffic. From then on they may open only the connections that some egress rule allows, and this policy has no `egress` section, which amounts to a default deny for egress: no database calls, no external calls, no DNS. Answers to the requests from `app=web` still leave, because replies on allowed connections are permitted. An ingress rule without `ports` allows all ports for its sources.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-network-policies-egress-dns',
    3,
    'Before an application connects to a name, it asks something else a question. Is that question allowed to leave the Pod?',
    [
      {
        key: 'default-deny-egress',
        question:
          'The policy below was added to the namespace `shop`, together with policies that allow the applications to reach their databases by Pod label. Since then the applications log errors such as "could not resolve host orders-db". What must be allowed in addition?',
        code: yaml(`apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: default-deny-egress
  namespace: shop
spec:
  podSelector: {}
  policyTypes:
    - Egress`),
        correct: 'Egress from the Pods to the cluster DNS on port 53, over UDP and TCP',
        wrong: [
          'Ingress to the Pods on port 53, so that the DNS answers can come back in',
          'Egress from the Pods to the API server, which resolves the names of Services',
          'Egress from the Pods to port 53 of their databases, which is where names are checked',
        ],
        why: 'A default deny for egress also blocks DNS queries. Applications address their databases by Service name, the lookup goes to the cluster DNS (CoreDNS) and never leaves the Pod, so nothing resolves although the database connections themselves are allowed. A further policy must allow egress to the DNS Pods on port 53 for UDP and TCP. Answers return as replies and need no ingress rule; the API server does not answer DNS queries.',
      },
      {
        key: 'smallest-addition',
        difficulty: 5,
        question:
          'The `app=api` Pods connect to `orders-db.shop.svc.cluster.local`, a Service in front of the `app=db` Pods, and fail at name resolution. CoreDNS runs in `kube-system` with the label `k8s-app=kube-dns`. Which additional egress rule fixes the problem and opens nothing else?',
        code: yaml(`apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: api-egress
  namespace: shop
spec:
  podSelector:
    matchLabels:
      app: api
  policyTypes:
    - Egress
  egress:
    - to:
        - podSelector:
            matchLabels:
              app: db
      ports:
        - protocol: TCP
          port: 5432`),
        correct:
          'To Pods `k8s-app=kube-dns` in the namespace `kube-system`, on UDP and TCP port 53',
        wrong: [
          'To Pods `k8s-app=kube-dns` selected by a lone `podSelector`, on UDP and TCP port 53',
          'To Pods `app=db` in the namespace `shop`, on UDP and TCP port 53',
          'To every destination, written as an empty rule `- {}` in the `egress` list',
        ],
        why: 'The lookup goes to CoreDNS, whose Pods are in `kube-system`. The rule therefore needs one `to` element that combines a `namespaceSelector` for `kube-system` (through the label `kubernetes.io/metadata.name`) with the `podSelector` `k8s-app=kube-dns`, and the ports 53 for UDP and TCP. A lone `podSelector` would look for DNS Pods in `shop`, where there are none. The database does not answer DNS, and an empty rule works but allows all egress.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-network-policies-additive',
    3,
    'When two policies select the same Pod, what is allowed: what both agree on, or what either one allows?',
    [
      {
        key: 'union',
        question:
          'Policy `db-from-frontend` already existed; `db-from-backup` is added later. Both are in the namespace `shop`. Which Pods in `shop` can now connect to TCP port 5432 of the `role=db` Pods?',
        code: yaml(`# db-from-frontend (spec)
podSelector:
  matchLabels:
    role: db
policyTypes:
  - Ingress
ingress:
  - from:
      - podSelector:
          matchLabels:
            role: frontend
    ports:
      - protocol: TCP
        port: 5432
---
# db-from-backup (spec)
podSelector:
  matchLabels:
    role: db
policyTypes:
  - Ingress
ingress:
  - from:
      - podSelector:
          matchLabels:
            role: backup
    ports:
      - protocol: TCP
        port: 5432`),
        correct: 'Both `role=frontend` and `role=backup` Pods: the allowed sets are added together',
        wrong: [
          'Only `role=backup` Pods: the policy that was created last replaces the earlier one',
          'Only `role=frontend` Pods: the policy that was created first has priority',
          'Neither: a source must be allowed by every policy that selects the Pod',
        ],
        why: 'Network policies do not conflict; they are additive. When several policies select a Pod for a direction, the allowed connections are the union of what each policy allows. So the database accepts port 5432 from frontend Pods and from backup Pods. Creation order and names play no part, and a connection needs to be allowed by one policy only.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-network-policies-no-deny-rules',
    4,
    'Every rule in a NetworkPolicy adds allowed traffic. Can a second policy take away what the first one gives?',
    [
      {
        key: 'cannot-subtract',
        question:
          'An administrator wants to stop Pods labeled `role=debug` from reaching the other Pods in `shop`, and adds `block-debug` next to the existing `allow-same-namespace`. Pods labeled `role=debug` can still connect. Which statements explain the result?',
        code: yaml(`# allow-same-namespace (spec)
podSelector: {}
policyTypes:
  - Ingress
ingress:
  - from:
      - podSelector: {}
---
# block-debug (spec)
podSelector: {}
policyTypes:
  - Ingress
ingress:
  - from:
      - podSelector:
          matchExpressions:
            - key: role
              operator: NotIn
              values:
                - debug`),
        right: [
          'What `allow-same-namespace` allows stays allowed: the policies are combined as a union',
          'A NetworkPolicy has no deny rules, so adding a policy can never remove an allowance',
        ],
        wrong: [
          'The policy `allow-same-namespace` sorts first by name and is therefore evaluated first',
          'A `matchExpressions` selector is not supported inside the `from` list of a rule',
          'The second policy needs a higher `priority` value than the first to take effect',
          'The Pods labeled `role=debug` must be restarted before a new policy applies to them',
        ],
        why: '`block-debug` on its own would admit only Pods without `role=debug`. But `allow-same-namespace` admits every Pod of the namespace, and the result is the union of both: everything in the namespace, the debug Pods included. Rules only ever allow; there is no deny rule, no priority field and no evaluation order. To exclude the debug Pods, the broad policy itself has to be narrowed. Label selectors with `matchExpressions` are valid there.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-network-policies-both-directions',
    4,
    'One connection has two ends. Which policy guards the sending end, which the receiving end, and must both agree?',
    [
      {
        key: 'egress-blocks',
        question:
          'Both policies below are in the namespace `shop`, with no other policies. An `app=api` Pod opens a connection to TCP port 5432 of an `app=db` Pod. What happens?',
        code: yaml(`# db-ingress (spec)
podSelector:
  matchLabels:
    app: db
policyTypes:
  - Ingress
ingress:
  - from:
      - podSelector:
          matchLabels:
            app: api
    ports:
      - protocol: TCP
        port: 5432
---
# api-egress (spec)
podSelector:
  matchLabels:
    app: api
policyTypes:
  - Egress
egress:
  - to:
      - podSelector:
          matchLabels:
            app: cache
    ports:
      - protocol: TCP
        port: 6379`),
        correct: 'It is denied: the egress policy of the source does not allow it',
        wrong: [
          'It is allowed: the ingress policy of the destination admits the source',
          'It is allowed: an ingress rule that names a Pod overrides the egress policy of that Pod',
          'It is denied: an ingress rule that has a `ports` list needs a matching egress rule on `db`',
        ],
        why: 'For a connection between two Pods, the egress policy on the source and the ingress policy on the destination must both allow it. `db-ingress` would admit the `app=api` Pod on port 5432, but `api-egress` isolates the `app=api` Pods for egress and allows only connections to `app=cache` Pods on port 6379. The connection is stopped at the source. An egress rule for `app=db` on port 5432 in `api-egress` would make it work.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-network-policies-replies',
    4,
    'A rule allows connections, not single packets. What about the packets that travel back on a connection that was allowed?',
    [
      {
        key: 'reply-traffic',
        question:
          'The policy below is the only policy in the namespace `shop`. An `app=api` Pod sends a query to port 5432 of an `app=db` Pod. Does the result reach the `app=api` Pod?',
        code: yaml(`apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: db-locked
  namespace: shop
spec:
  podSelector:
    matchLabels:
      app: db
  policyTypes:
    - Ingress
    - Egress
  ingress:
    - from:
        - podSelector:
            matchLabels:
              app: api
      ports:
        - protocol: TCP
          port: 5432`),
        correct:
          'Yes: replies on an allowed connection are allowed; `db` cannot open connections itself',
        wrong: [
          'No: the answer is egress traffic of `db`, and the policy has no egress rule for it',
          'No: the `app=api` Pod needs an ingress policy that admits traffic from port 5432',
          'Yes: an ingress rule automatically creates the mirrored egress rule for its sources',
        ],
        why: 'Policies decide whether a connection may be established, in the direction in which it is opened. The connection from `app=api` to `app=db` on port 5432 is allowed by the ingress rule, and reply traffic on an allowed connection is implicitly allowed, so the result returns. The missing egress rules mean that the database Pods cannot start connections of their own, for example to another server. No mirrored rule is created.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-network-policies-namespaced',
    1,
    'A NetworkPolicy is created in a namespace. How far does even its broadest selector reach?',
    [
      {
        key: 'other-namespace-unaffected',
        question:
          'The policy shown is the only policy in the cluster. What does it change for the Pods in the namespace `billing`?',
        code: plain(`$ kubectl get networkpolicy --all-namespaces
NAMESPACE   NAME               POD-SELECTOR   AGE
shop        default-deny-all   <none>         3m`),
        correct: 'Nothing for their own isolation: the policy selects Pods in `shop` only',
        wrong: [
          'They are isolated as well: an empty selector covers all Pods of the cluster',
          'They are isolated as soon as one of them opens a connection to a Pod in `shop`',
          'They lose their outgoing connections, but still accept incoming ones',
        ],
        why: 'A NetworkPolicy is a namespaced object, and its `podSelector` selects Pods of its own namespace only; the empty selector shown as `<none>` means all Pods in `shop`. Pods in `billing` are not selected by any policy and remain non-isolated. Their connections to Pods in `shop` are refused there, at the isolated end, but that does not isolate the `billing` Pods. Each namespace needs its own default policy.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-network-policies-end-port',
    2,
    'One entry under `ports` can describe more than a single port. Which two fields mark the two ends?',
    [
      {
        key: 'range',
        question: 'Which destination ports does the egress rule below allow?',
        code: yaml(`egress:
  - to:
      - ipBlock:
          cidr: 10.50.0.0/24
    ports:
      - protocol: TCP
        port: 32000
        endPort: 32768`),
        correct: 'Every TCP port from 32000 through 32768',
        wrong: [
          'Only the two TCP ports 32000 and 32768',
          'TCP port 32000, which is translated to port 32768 on the way out',
          'TCP port 32000 for requests and port 32768 for the replies',
        ],
        why: '`endPort` turns a port entry into a range: together with `port` it allows all ports from `port` to `endPort`, both included. It must be equal to or greater than `port`, and it requires a numeric `port`. NetworkPolicies do not translate ports and need no separate entry for replies. Like the rest of a policy, the field depends on a network plugin that supports it.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-network-policies-allow-all',
    4,
    'A rule with no `from` and no `ports` has no conditions. What does a rule without conditions match?',
    [
      {
        key: 'empty-rule-next-to-deny',
        question:
          'Both policies below exist in the namespace `shop`. Which incoming connections do the Pods in `shop` accept?',
        code: yaml(`apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: default-deny-ingress
  namespace: shop
spec:
  podSelector: {}
  policyTypes:
    - Ingress
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: open
  namespace: shop
spec:
  podSelector: {}
  policyTypes:
    - Ingress
  ingress:
    - {}`),
        correct:
          'Every connection: the empty rule allows every source and port, and allowances add up',
        wrong: [
          'No connection: a default deny policy overrides every other policy in its namespace',
          'No connection: an empty rule `{}` allows nothing, just like a missing `ingress` list',
          'Only connections from Pods in `shop`: an empty rule matches the local namespace',
        ],
        why: 'A rule restricts by its `from` and `ports` parts; an empty rule `{}` has neither and therefore matches all sources on all ports. That is different from having no rules at all, which allows nothing. Since policies are additive, the Pods accept what either policy allows, and `open` allows everything, so the default deny has no remaining effect. A "default deny" is not stronger than other policies; it is only a policy that allows nothing.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-network-policies-write-policy',
    5,
    'Decide first which Pods the requirements restrict, then in which directions, then what exactly must stay open.',
    [
      {
        key: 'database-lockdown',
        question:
          'The namespace `shop` has no policies yet. Which single NetworkPolicy in `shop` meets all the requirements below?',
        code: plain(`Requirements
1. The app=db Pods accept connections only from app=api Pods, and only on TCP port 5432.
2. The app=db Pods must not be able to open any connection themselves.
3. Nothing changes for any other Pod, in either direction.`),
        correct:
          'Selects `app=db`; types Ingress and Egress; ingress from `app=api` on TCP 5432; no egress rules',
        wrong: [
          'Selects `app=db`; type Ingress only; ingress from `app=api` on TCP 5432; no egress rules',
          'Selects `app=api`; types Ingress and Egress; egress to `app=db` on TCP 5432; no ingress rules',
          'Selects all Pods; types Ingress and Egress; ingress from `app=api` on TCP 5432; no egress rules',
        ],
        why: 'The restrictions concern the database Pods, so the policy selects `app=db`. Listing `Ingress` with one rule for `app=api` on TCP 5432 meets the first requirement; listing `Egress` without any egress rule denies all connections the database would open, which meets the second, while replies to the API still flow. With `Ingress` only, the database could still connect out. Selecting `app=api` or all Pods restricts Pods that the third requirement says to leave alone.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-network-policies-trace-connections',
    5,
    'Take one connection at a time. Is the source allowed to send it, and is the destination allowed to receive it? Both must be true.',
    [
      {
        key: 'three-tiers',
        question:
          'The namespace `shop` contains exactly the five policies summarized below, and the Pods `app=web`, `app=api` and `app=db`. DNS lookups work. Which statements about new connections are correct?',
        code: plain(`default-deny-all   selects all Pods    types Ingress, Egress   no rules
allow-dns          selects all Pods    type Egress             to the cluster DNS Pods, UDP and TCP 53
api-ingress        selects app=api     type Ingress            from app=web, TCP 8080
web-egress         selects app=web     type Egress             to app=api, TCP 8080
api-egress         selects app=api     type Egress             to app=db, TCP 5432`),
        right: [
          'From `app=web` to TCP port 8080 of `app=api`: it succeeds',
          'From `app=api` to TCP port 5432 of `app=db`: it fails, as no policy admits it at `app=db`',
        ],
        wrong: [
          'From `app=api` to TCP port 5432 of `app=db`: it succeeds, as `api-egress` allows it',
          'From `app=api` to TCP port 8080 of `app=web`: it succeeds, as replies are allowed',
          'From `app=web` to TCP port 5432 of `app=db`: it succeeds, by way of `api-egress`',
          'From `app=web` to TCP port 9090 of `app=api`: it succeeds, as the source is admitted',
        ],
        why: 'Every Pod is isolated in both directions by `default-deny-all`, so each connection needs an egress allowance at the source and an ingress allowance at the destination. Web to API on 8080 has both (`web-egress`, `api-ingress`). API to database has the egress half only: no policy allows ingress to `app=db`, so it fails until one is added. A new connection from API to web is not a reply. Web has no egress rule for the database, and port 9090 is in no rule.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-network-policies-enforcement',
    2,
    'The API server stores the policy. Which component has to turn it into packet filtering?',
    [
      {
        key: 'plugin-without-support',
        question:
          'A cluster uses a simple network plugin that provides Pod connectivity and nothing else. The commands below run without errors, yet the last connection succeeds. Why?',
        code: plain(`$ kubectl apply -f default-deny-ingress.yaml
networkpolicy.networking.k8s.io/default-deny-ingress created
$ kubectl get networkpolicy
NAME                   POD-SELECTOR   AGE
default-deny-ingress   <none>         2m
$ kubectl exec deploy/web -- wget -qO- -T 3 http://db:8080/health
ok`),
        correct: 'The network plugin does not implement NetworkPolicy, so the policy has no effect',
        wrong: [
          'Existing Pods keep their old rules; the policy applies to Pods created after it',
          'The policy takes effect only after kube-proxy has been restarted on every node',
          'Connections that go through a Service are exempt from network policies',
        ],
        why: 'NetworkPolicies are enforced by the network plugin, not by the API server. If the plugin in use does not support them, the API server still accepts and stores the object, and nothing warns you, but no traffic is filtered. The cluster needs a network plugin that implements NetworkPolicy. With such a plugin the policy applies to existing Pods as well, and traffic through a Service is filtered like any other Pod traffic.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-network-policies-enforcement-parts',
    3,
    'Separate two jobs: accepting and storing the object, and filtering packets on the nodes. Who does which?',
    [
      {
        key: 'who-enforces',
        question:
          'A team prepares a new cluster and plans to rely on policies such as the one below. Which statements about how NetworkPolicies take effect are correct?',
        code: yaml(`apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: default-deny-all
  namespace: shop
spec:
  podSelector: {}
  policyTypes:
    - Ingress
    - Egress`),
        right: [
          'The network plugin enforces them, so the cluster needs a plugin that supports NetworkPolicy',
          'Without such a plugin the object is still accepted and stored, but it filters nothing',
        ],
        wrong: [
          'The API server filters the packets itself and rejects connections that are not allowed',
          'kubectl refuses to apply a NetworkPolicy when the cluster cannot enforce it',
          'The container runtime enforces them, so they work the same with every network plugin',
          'One such policy in `shop` also protects the Pods of every namespace created later',
        ],
        why: 'The NetworkPolicy API is part of Kubernetes, but its implementation is left to the network plugin. A plugin with support watches the policies and filters traffic on the nodes; with a plugin that lacks it, creating a policy succeeds and silently changes nothing. The API server and kubectl only validate and store the object, and the container runtime is not involved. Policies are namespaced, so every namespace needs its own.',
      },
    ],
  ),
];

/** Question families by skill id. */
export const networkingQuestions: Readonly<Record<string, readonly QuestionSource[]>> = {
  'k8s-services': services,
  'k8s-ingress-gateway': ingressGateway,
  'k8s-network-policies': networkPolicies,
};
