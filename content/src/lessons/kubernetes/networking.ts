import type { LessonSource } from '@pracstack/content-model';
import { doc, text, yaml } from '../helpers';

const VERSIONS = 'Kubernetes v1.37 and kubectl v1.37; Gateway API v1 resources (December 2026)';

const servicesLesson: LessonSource = {
  skillId: 'k8s-services',
  version: 1,
  versions: VERSIONS,
  summary:
    'How Pods reach each other on the Pod network, why a Service gives a changing set of Pods one stable address and name, which Service type fits which need, and how CoreDNS turns Service names into addresses.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'With plain containers you publish ports on a host and wire containers together on a network you created. Kubernetes starts from a simpler rule, the Pod network model. Every Pod gets its own IP address, unique in the cluster. The containers of one Pod share that address and reach each other over `localhost`. Any Pod can connect to any other Pod, on the same node or another one, directly and without network address translation (NAT): the receiver sees the real address of the sender. A network plugin, installed in the cluster, makes this true; Kubernetes itself only states the rule.',
    },
    {
      kind: 'paragraph',
      text: 'So a Pod can already call another Pod by IP address. The trouble is that Pod addresses are ephemeral. A Pod that crashes, is rescheduled or is replaced during a rollout is a new Pod with a new address, and a Deployment with three replicas has three addresses that change over time. Clients need something that stays put. That is a Service: a named object with a stable virtual IP address (the cluster IP) and a stable DNS name, in front of a set of Pods that it finds by their labels.',
    },
    {
      kind: 'paragraph',
      text: 'Three pieces work together. The Service has a `selector`; the control plane continuously looks up the Pods whose labels match it and records the addresses of those that are Ready in EndpointSlice objects. On every node runs kube-proxy, which watches Services and EndpointSlices and programs packet forwarding rules (iptables or nftables on Linux), so that a connection to the cluster IP is redirected to one of the ready Pods. And CoreDNS, the cluster DNS server, publishes a name for the Service, so that clients do not even need the cluster IP.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  client["Client Pod in namespace library"]
  dns["CoreDNS, reached through the Service kube-dns"]
  svc["Service reviews: cluster IP, port 80"]
  eps["EndpointSlice: ready Pod addresses, port 8080"]
  p1["Pod reviews-1 at 10.244.1.5:8080"]
  p2["Pod reviews-2 at 10.244.2.9:8080"]
  client -->|"1. look up reviews"| dns
  client -->|"2. connect to cluster IP, port 80"| svc
  svc -. "selector app=reviews" .-> eps
  svc -->|"kube-proxy rules pick one"| p1
  svc -->|"kube-proxy rules pick one"| p2`,
      caption:
        'A client Pod first asks CoreDNS for the name reviews and receives the cluster IP of the Service. It then connects to that cluster IP on the Service port 80. The Service selector app=reviews determines the EndpointSlice, which lists the addresses of the ready Pods and the target port 8080. Forwarding rules written by kube-proxy on the node send the connection to one of those Pods.',
    },
    {
      kind: 'paragraph',
      text: 'A Service has up to three port numbers, and mixing them up is the most common source of errors. `port` is where the Service listens on its cluster IP; clients use it. `targetPort` is where the container listens in the Pod; it defaults to the value of `port`, and it may be the name of a container port instead of a number. `nodePort` exists only for the types that open a port on the nodes. In `kubectl get service`, the PORT(S) column shows `port/protocol`, or `port:nodePort/protocol`.',
    },
    {
      kind: 'list',
      items: [
        '`ClusterIP` (the default): a virtual IP reachable only from inside the cluster. The normal choice for traffic between applications.',
        '`NodePort`: a cluster IP plus the same port opened on the nodes, taken from a range that is 30000-32767 by default. Reachable from outside as `<node IP>:<nodePort>`.',
        '`LoadBalancer`: a node port Service plus an external load balancer that something outside Kubernetes must provide, usually a cloud provider integration. Without a provider the external IP stays `<pending>`.',
        'Headless (`clusterIP: None`): no virtual IP and no proxying. DNS returns the addresses of the ready Pods themselves, for clients that need to know each one.',
        '`ExternalName`: no selector and no proxying. DNS answers with a CNAME record for a host name outside the cluster.',
      ],
    },
    {
      kind: 'paragraph',
      text: 'Names complete the picture. CoreDNS gives every Service the record `<service>.<namespace>.svc.cluster.local` (`cluster.local` is the default cluster domain). The kubelet writes an `/etc/resolv.conf` into each Pod that points at the cluster DNS and lists search domains beginning with the namespace of the Pod. That is why a Pod can call a Service in its own namespace by the bare name, a Service elsewhere as `<service>.<namespace>`, and any Service by the full name.',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'Run everything in this lesson on a cluster of your own; kind and minikube both give you one on a laptop in minutes. Create a Deployment, expose it, look at the EndpointSlice, then break the selector on purpose and watch the endpoints vanish. Reading prepares you; the CKA and CKAD exams are solved at a command line.',
    },
  ],
  concepts: [
    {
      term: 'The Pod network',
      text: 'One flat network on which every Pod has its own address and can reach every other Pod without NAT. Agents on a node, such as the kubelet, can reach the Pods on that node. Containers in a Pod share the network namespace of the Pod, so two containers of one Pod cannot both listen on the same port. Addresses belong to Pods, not to Deployments: a replacement Pod gets a new one.',
    },
    {
      term: 'Selectors and EndpointSlices',
      text: 'A Service selects Pods whose labels include every pair of its `selector`. For each Service with a selector the control plane maintains EndpointSlices (API group `discovery.k8s.io/v1`) that list the Pod addresses, whether each is ready, and the target port. They carry the label `kubernetes.io/service-name`, which is how you find them: `kubectl get endpointslices -l kubernetes.io/service-name=<service>`. The older Endpoints API (`kubectl get endpoints`) has been deprecated since v1.33; you will still see it in older material. A Service without a selector gets no EndpointSlices; you can write them yourself to point a Service at addresses outside the cluster.',
    },
    {
      term: 'Readiness decides who gets traffic',
      text: 'Only Pods that are Ready are used as backends. A Pod whose readiness probe fails stays in the EndpointSlice marked as not ready and receives no traffic through the Service; when the probe passes it is used again.',
    },
    {
      term: 'kube-proxy',
      text: 'The default implementation of the Service virtual IP. It runs on every node, watches Services and EndpointSlices, and keeps forwarding rules in the kernel up to date. Packets are redirected by those rules; they do not pass through the kube-proxy process, and by default the backend for a new connection is picked at random. It does not assign Pod addresses (the network plugin does) and does not resolve names (CoreDNS does).',
    },
    {
      term: 'NodePort and LoadBalancer',
      text: 'The types build on each other. A `NodePort` Service is a `ClusterIP` Service that is also reachable on a port of the nodes. If you set `nodePort` yourself it must lie in the configured range and be free, or the request is refused; if you leave it out, one is allocated. A `LoadBalancer` Service is normally a `NodePort` Service for which an external load balancer is requested as well. Kubernetes contains no load balancer of its own.',
    },
    {
      term: 'Headless Services and StatefulSet Pod names',
      text: 'Setting `clusterIP: None` makes a Service headless: kube-proxy ignores it, and a DNS lookup of its name returns one A record per ready Pod. Combined with a StatefulSet that names the Service in `serviceName`, each Pod also gets a stable name of its own: `<pod>.<service>.<namespace>.svc.cluster.local`, for example `store-0.store-hs.library.svc.cluster.local`.',
    },
    {
      term: 'DNS for Services: search domains and `ndots`',
      text: 'The `/etc/resolv.conf` of a Pod in the namespace `library` contains `search library.svc.cluster.local svc.cluster.local cluster.local` and `options ndots:5`. A name with fewer than five dots is first tried with each search domain appended, in order, and only then as written. So `reviews` becomes `reviews.library.svc.cluster.local`, and `reviews.archive` is found through the second search domain as `reviews.archive.svc.cluster.local`. The price is that an external name such as `www.example.org` causes failed lookups for the search domains first; a trailing dot (`www.example.org.`) marks a name as complete and skips the search.',
    },
    {
      term: '`dnsPolicy`',
      text: 'A Pod field that decides where its resolver configuration comes from. `ClusterFirst` is used when the field is not set: cluster names go to CoreDNS and other names are forwarded upstream. `Default`, despite the name, is not the default: the Pod inherits the resolver configuration of its node and does not know Service names. `ClusterFirstWithHostNet` is what a Pod with `hostNetwork: true` needs to use the cluster DNS, because `ClusterFirst` falls back to the node configuration for such Pods. `None` ignores both and takes everything from `dnsConfig`.',
    },
    {
      term: 'CoreDNS in the cluster',
      text: 'CoreDNS runs as a Deployment named `coredns` in `kube-system`. Its Pods carry the label `k8s-app=kube-dns` and sit behind a Service named `kube-dns`; both names are kept for compatibility with the DNS server that CoreDNS replaced. The cluster IP of that Service is the `nameserver` in every Pod. The configuration, called the Corefile, is stored in the ConfigMap `coredns`: a server block of plugins such as `kubernetes` (answers names of the cluster domain from Services and EndpointSlices), `forward` (passes all other names to upstream resolvers), `cache`, `errors`, `loop` and `reload`.',
    },
    {
      term: 'Session affinity and traffic policies',
      text: 'Two fields to recognize. `sessionAffinity: ClientIP` sends connections from the same client address to the same Pod (the default is `None`). `externalTrafficPolicy` applies to traffic that enters through a node port or load balancer: with the default `Cluster`, any node forwards to any ready Pod; with `Local`, a node forwards only to ready Pods running on that node, and a node without one forwards nothing.',
    },
  ],
  examples: [
    {
      title: 'Exposing a Deployment inside the cluster',
      goal: 'Give three replicas of an application one stable address, and check which Pods are behind it.',
      code: text(`$ kubectl create deployment reviews --image=nginx:1.29 --replicas=3 -n library
deployment.apps/reviews created
$ kubectl expose deployment reviews --port=80 --target-port=80 -n library
service/reviews exposed
$ kubectl get service reviews -n library
NAME      TYPE        CLUSTER-IP      EXTERNAL-IP   PORT(S)   AGE
reviews   ClusterIP   10.96.142.208   <none>        80/TCP    5s
$ kubectl get endpointslices -l kubernetes.io/service-name=reviews -n library
NAME            ADDRESSTYPE   PORTS   ENDPOINTS                             AGE
reviews-9xk4v   IPv4          80      10.244.1.5,10.244.2.9,10.244.2.10     5s`),
      steps: [
        '`kubectl create deployment` labels the Pods `app=reviews` and uses the same pair as the selector of the Deployment.',
        '`kubectl expose` writes a Service for an existing resource. It copies the selector of the Deployment, names the Service after it, and creates a `ClusterIP` Service unless `--type` says otherwise.',
        'The Service received a cluster IP from the Service address range of the cluster. EXTERNAL-IP is `<none>` because this type is internal.',
        'The EndpointSlice lists the three Pod addresses and the target port. If the ENDPOINTS column were empty, the first things to compare would be the selector and the Pod labels.',
      ],
    },
    {
      title: 'A NodePort Service with a named target port',
      goal: 'Reach an application from outside the cluster through a port on the nodes, without tying the Service to a container port number.',
      code: yaml(`apiVersion: v1
kind: Service
metadata:
  name: covers
  namespace: library
spec:
  type: NodePort
  selector:
    app: covers
  ports:
    - name: web
      port: 80
      targetPort: http-alt
      nodePort: 30950`),
      steps: [
        'Inside the cluster, clients use `covers.library:80`. The cluster IP still exists; a node port is an addition.',
        '`targetPort: http-alt` refers to a container port with that name in the Pod template. The number behind the name can differ between Pods, for example during a rollout that changes it.',
        'From outside, the application answers at port 30950 of the nodes. The value must be inside the node port range, 30000-32767 unless the cluster was configured otherwise.',
        'Each port of a Service can have a name, and when a Service has more than one port, every port must have one.',
      ],
    },
    {
      title: 'Following a name from a Pod',
      goal: 'See how a short name becomes a full Service name, and what the resolver in a Pod is configured with.',
      code: text(`$ kubectl run probe --rm -it --image=busybox:1.36 -n library -- sh
/ # cat /etc/resolv.conf
search library.svc.cluster.local svc.cluster.local cluster.local
nameserver 10.96.0.10
options ndots:5
/ # nslookup reviews
# answers with the cluster IP of the Service reviews in the namespace library
/ # nslookup loans.archive
# answers with the cluster IP of the Service loans in the namespace archive
/ # nslookup loans
# fails: there is no Service named loans in the namespace library`),
      steps: [
        'The `nameserver` is the cluster IP of the Service `kube-dns` in `kube-system`, behind which the CoreDNS Pods answer.',
        '`reviews` has no dots, so the first search domain is appended and `reviews.library.svc.cluster.local` resolves.',
        '`loans.archive` fails with the first search domain and succeeds with the second: `loans.archive.svc.cluster.local`.',
        'The bare name `loans` is only tried within the search domains. None of them leads to the namespace `archive`, so the namespace has to be part of the name.',
      ],
    },
    {
      title: 'A headless Service for a StatefulSet',
      goal: 'Let clients address each replica of a clustered store by its own stable name.',
      code: yaml(`apiVersion: v1
kind: Service
metadata:
  name: store-hs
  namespace: library
spec:
  clusterIP: None
  selector:
    app: store
  ports:
    - port: 6379
---
apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: store
  namespace: library
spec:
  serviceName: store-hs
  replicas: 2
  selector:
    matchLabels:
      app: store
  template:
    metadata:
      labels:
        app: store
    spec:
      containers:
        - name: redis
          image: redis:8`),
      steps: [
        '`clusterIP: None` means no virtual IP is allocated. `kubectl get service` shows `None` in the CLUSTER-IP column.',
        'A lookup of `store-hs.library.svc.cluster.local` returns the addresses of both Pods once they are Ready; the client picks one.',
        'Because the StatefulSet names the Service in `serviceName`, the Pods `store-0` and `store-1` can be addressed individually, for example as `store-1.store-hs.library.svc.cluster.local`.',
        'When `store-1` is replaced, the new Pod keeps the name and gets a new address; the DNS record follows.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'A selector that does not match the Pod labels',
      text: 'The Service is created without complaint, gets a cluster IP and a DNS name, and sends traffic nowhere, because no Pod matches. A selector is not checked against anything when you apply it. Compare `kubectl get service <name> -o yaml` with `kubectl get pods --show-labels`, and look at the EndpointSlice: no addresses means the selector (or readiness) is the problem, not the network.',
      wrong: yaml(`# Pods are labeled app: covers
selector:
  app: cover`),
      right: yaml(`selector:
  app: covers`),
    },
    {
      title: 'Pointing `targetPort` at the wrong port',
      text: 'If `targetPort` is left out it equals `port`. A Service with `port: 80` in front of a container that listens on 3000 then forwards to port 80 of the Pod, where nothing listens, and clients see refused connections although the EndpointSlice lists the Pods. The port shown in the EndpointSlice must be the one the process really uses. The `containerPort` in a Pod template does not help here: it is documentation, and it neither opens nor closes a port.',
    },
    {
      title: 'Calling a Service in another namespace by its bare name',
      text: 'Short names are completed with the namespace of the caller. A Pod in `library` that calls `loans` asks for `loans.library.svc.cluster.local`. Namespaces do not block traffic by themselves; the name is simply looked up in the wrong place. Use `loans.archive` or the full name.',
    },
    {
      title: 'Waiting for an external IP that cannot arrive',
      text: 'On a cluster with no load balancer implementation, a `LoadBalancer` Service shows `<pending>` under EXTERNAL-IP forever. It is not broken: it still works through its cluster IP and its node port.',
    },
  ],
  docs: [
    doc('Kubernetes: Service', 'https://kubernetes.io/docs/concepts/services-networking/service/'),
    doc(
      'Kubernetes: DNS for Services and Pods',
      'https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/',
    ),
    doc(
      'Kubernetes: EndpointSlices',
      'https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/',
    ),
    doc(
      'Kubernetes: virtual IPs and Service proxies',
      'https://kubernetes.io/docs/reference/networking/virtual-ips/',
    ),
    doc(
      'Kubernetes: debug Services',
      'https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/',
    ),
    doc(
      'Kubernetes: customizing DNS Service',
      'https://kubernetes.io/docs/tasks/administer-cluster/dns-custom-nameservers/',
    ),
  ],
};

const ingressGatewayLesson: LessonSource = {
  skillId: 'k8s-ingress-gateway',
  version: 1,
  versions: VERSIONS,
  summary:
    'How HTTP traffic from outside the cluster is routed to Services by host name and path: with Ingress and an Ingress controller, and with the Gateway API, where GatewayClass, Gateway and HTTPRoute divide the work between roles.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'A Service of type `NodePort` or `LoadBalancer` exposes one application on one port. A real system has many HTTP applications that should share one entry point: one address, ports 80 and 443, with requests sorted by host name and URL path, and TLS handled in one place. That sorting happens at the HTTP layer (layer 7), which a Service knows nothing about. Kubernetes has two APIs for it: Ingress, the older one, and the Gateway API, its successor.',
    },
    {
      kind: 'paragraph',
      text: 'Both follow the same principle, and it is the first thing to understand. The resource you write is only a description stored in the API server. A separate program, a controller, watches those resources and configures a real proxy or load balancer to match. For Ingress that program is an Ingress controller; for the Gateway API it is a Gateway controller, also called an implementation. Kubernetes does not start one for you. In a cluster without a controller, an Ingress or an HTTPRoute is accepted, stored, and does nothing.',
    },
    {
      kind: 'paragraph',
      text: 'An Ingress (`networking.k8s.io/v1`) holds a list of rules. A rule may name a `host`; it then applies only to requests whose Host header matches, and a rule without a host applies to all requests. Each rule has `paths`, and each path has a `pathType` and a backend: the name of a Service in the same namespace and one of the ports of that Service. `spec.defaultBackend` receives requests that match no rule; if it is not set, what happens to such requests is up to the controller. A `tls` section names the hosts to serve over HTTPS and a Secret of type `kubernetes.io/tls` that holds the certificate (`tls.crt`) and private key (`tls.key`).',
    },
    {
      kind: 'list',
      items: [
        '`Exact`: the path must equal the request path exactly, including case. `/reports` does not match `/reports/`.',
        '`Prefix`: matches by whole path elements, the parts between slashes. `/invoices` matches `/invoices`, `/invoices/` and `/invoices/2026`, but not `/invoicesold`.',
        '`ImplementationSpecific`: matching is left to the controller of the IngressClass.',
        'Precedence: when several paths match, the longest matching path wins; if two are equally long, `Exact` wins over `Prefix`. The order in the manifest does not matter.',
      ],
    },
    {
      kind: 'paragraph',
      text: 'Ingress is stable and will stay, but the API is frozen: it receives no new features. Everything beyond hosts, paths and TLS, such as timeouts, rewrites, header matching or traffic splitting, is done with annotations that each controller defines for itself, so manifests are not portable between controllers. The Kubernetes project recommends the Gateway API for new work. Be careful with older tutorials when choosing a controller: the community Ingress NGINX controller (`ingress-nginx`), for years the usual example, was retired in March 2026 and receives no further fixes. Existing installations keep running, but it is not a choice for a new cluster.',
    },
    {
      kind: 'paragraph',
      text: 'The Gateway API splits what an Ingress bundles into three kinds, each owned by a different role. A GatewayClass, offered by an infrastructure provider, names a controller. A Gateway, created by a cluster operator, is an entry point: it refers to a class and defines listeners (port, protocol, optional host name, TLS certificates) and decides which namespaces may attach routes. An HTTPRoute, written by an application developer, attaches to a Gateway and maps hosts, paths and headers to Services. These kinds are not built into Kubernetes: they are installed as custom resource definitions (CRDs), and a controller that implements them is installed separately.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart TB
  gc["GatewayClass lib-class: names the controller"]
  gw["Gateway lib-gw in namespace platform: listeners"]
  r1["HTTPRoute site in namespace reading"]
  r2["HTTPRoute loans in namespace lending"]
  s1["Service site-web"]
  s2["Service loans-api"]
  gw -->|gatewayClassName| gc
  r1 -->|parentRefs| gw
  r2 -->|parentRefs| gw
  r1 -->|backendRefs| s1
  r2 -->|backendRefs| s2`,
      caption:
        'A Gateway named lib-gw in the namespace platform refers to the GatewayClass lib-class through gatewayClassName; the class names the controller. Two HTTPRoutes in other namespaces, site in reading and loans in lending, attach to the Gateway through parentRefs. Each route sends requests to a Service in its own namespace through backendRefs: site-web and loans-api.',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'Try both APIs on a cluster of your own (kind or minikube). Install a controller that is maintained today and supports the API you are testing, create two small Deployments with Services, and route to them by path. Then remove the controller and watch the same resources stop having any effect.',
    },
  ],
  concepts: [
    {
      term: 'Ingress controller',
      text: 'The program that makes Ingress resources real. It runs in the cluster (usually as a Deployment behind a `LoadBalancer` or `NodePort` Service) or drives a load balancer of a cloud provider, watches Ingress objects, and reports the address it serves in the status of the Ingress, which `kubectl get ingress` shows in the ADDRESS column.',
    },
    {
      term: 'IngressClass and `ingressClassName`',
      text: 'An IngressClass is a cluster-scoped object whose `spec.controller` names a controller. An Ingress chooses one with `spec.ingressClassName`. A class annotated with `ingressclass.kubernetes.io/is-default-class: "true"` is the default: an Ingress created without a class is assigned it. If more than one class is marked as default, Ingress objects without a class can no longer be created. The annotation `kubernetes.io/ingress.class` on an Ingress is the deprecated predecessor of the field.',
    },
    {
      term: 'TLS on an Ingress',
      text: 'The controller terminates TLS on port 443 using the Secret named in `tls.secretName`; from there the request goes to the Service unencrypted unless the controller is configured otherwise. The hosts under `tls.hosts` must match the hosts of the rules explicitly. A wildcard rule host such as `*.read.example.test` covers exactly one extra label: `eu.read.example.test`, but neither `read.example.test` nor `a.eu.read.example.test`.',
    },
    {
      term: 'GatewayClass and Gateway',
      text: 'A GatewayClass (`gateway.networking.k8s.io/v1`) has a `controllerName`, much like an IngressClass. A Gateway refers to it with `gatewayClassName` and lists `listeners`, each with a `name`, a `protocol` (such as `HTTP` or `HTTPS`), a `port`, optionally a `hostname`, and for HTTPS a `tls` block whose `certificateRefs` point at Secrets. The controller provisions or configures the data plane for the Gateway and assigns it an address.',
    },
    {
      term: 'HTTPRoute',
      text: 'An HTTPRoute lists the Gateways it wants to attach to in `parentRefs` and the host names it serves in `hostnames`. Each rule has `matches`, `filters` and `backendRefs`. A match can combine a path (`type: PathPrefix` or `Exact`), headers, query parameters and a method; all conditions inside one match must hold, while several entries under `matches` are alternatives. A rule without matches matches every request. Among matching rules the most specific one wins, for example the longer path prefix.',
    },
    {
      term: 'Weights and filters',
      text: 'A rule can have several `backendRefs`, each with a `weight`. Weights are proportions: a backend receives its weight divided by the sum of the weights in that rule. An omitted weight is 1, and weight 0 means no traffic. Filters change a matched request or its response: `RequestHeaderModifier`, `ResponseHeaderModifier`, `RequestRedirect` and `URLRewrite` are among the types.',
    },
    {
      term: 'Attaching routes: `allowedRoutes`',
      text: 'Attachment needs both sides to agree. The route names the Gateway (with `namespace` in `parentRefs` when the Gateway is elsewhere), and the listener must admit the route. By default a listener accepts routes only from the namespace of the Gateway (`allowedRoutes.namespaces.from: Same`). `All` accepts every namespace, and `Selector` accepts namespaces whose labels match a selector. If listener and route both set host names, they must have at least one in common.',
    },
    {
      term: 'ReferenceGrant',
      text: 'A reference from a route to a Service in another namespace, or from a Gateway to a Secret in another namespace, is honored only if the owner of the target agrees. The agreement is a ReferenceGrant created in the namespace of the target. Its `from` lists who may refer (group, kind and namespace of the referrer) and its `to` lists what may be referred to (group and kind, with `group: ""` for core kinds such as Service and Secret). It is served as `gateway.networking.k8s.io/v1` in current Gateway API releases; older manifests use `v1beta1`. Route-to-Gateway attachment does not use it; that is the job of `allowedRoutes`.',
    },
  ],
  examples: [
    {
      title: 'An Ingress with two hosts, paths and TLS',
      goal: 'Route a website and its API by host and path through one entry point, with HTTPS for the website.',
      code: yaml(`apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: reading-room
  namespace: reading
spec:
  ingressClassName: lib-proxy
  tls:
    - hosts:
        - read.example.test
      secretName: read-example-tls
  rules:
    - host: read.example.test
      http:
        paths:
          - path: /search
            pathType: Prefix
            backend:
              service:
                name: finder
                port:
                  number: 9000
          - path: /
            pathType: Prefix
            backend:
              service:
                name: site-web
                port:
                  number: 80
    - host: api.read.example.test
      http:
        paths:
          - path: /v1
            pathType: Prefix
            backend:
              service:
                name: loans-api
                port:
                  number: 8080`),
      steps: [
        '`ingressClassName: lib-proxy` hands the Ingress to the controller named by the IngressClass `lib-proxy`. Without a controller for that class nothing happens.',
        'A request for `read.example.test/search/authors` matches both `/search` and `/`; the longer path wins, so it goes to `finder` on port 9000. `read.example.test/about` goes to `site-web`.',
        '`api.read.example.test/v1/loans` goes to `loans-api`. `api.read.example.test/v2/loans` matches no path; with no `defaultBackend`, the controller decides how to answer, often with a 404 response.',
        'HTTPS for `read.example.test` is terminated by the controller with the certificate in the Secret `read-example-tls`. The API host is not listed under `tls`, so that certificate is not offered for it.',
      ],
    },
    {
      title: 'A Gateway and a route attached to it',
      goal: 'Offer a shared HTTP entry point as an operator, and attach an application route as a developer in another namespace.',
      code: yaml(`apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata:
  name: lib-gw
  namespace: platform
spec:
  gatewayClassName: lib-class
  listeners:
    - name: web
      protocol: HTTP
      port: 80
      allowedRoutes:
        namespaces:
          from: Selector
          selector:
            matchLabels:
              gateway-access: granted
---
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: site
  namespace: reading
spec:
  parentRefs:
    - name: lib-gw
      namespace: platform
  hostnames:
    - read.example.test
  rules:
    - matches:
        - path:
            type: PathPrefix
            value: /search
      backendRefs:
        - name: finder
          port: 9000
    - backendRefs:
        - name: site-web
          port: 80`),
      steps: [
        'The Gateway belongs to the operator. Its listener accepts routes from namespaces labeled `gateway-access=granted`; with no `allowedRoutes` it would accept routes from `platform` only.',
        'The route belongs to the developer. `parentRefs` names the Gateway and its namespace. It attaches only if the namespace `reading` carries the label the listener asks for.',
        'The first rule takes paths under `/search`. The second rule has no `matches`, so it matches everything else for the host.',
      ],
    },
    {
      title: 'Shifting traffic to a new version',
      goal: 'Send a small share of requests to version 2 of a Service, and let testers reach it on demand.',
      code: yaml(`apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: loans
  namespace: lending
spec:
  parentRefs:
    - name: lib-gw
      namespace: platform
  hostnames:
    - api.read.example.test
  rules:
    - matches:
        - headers:
            - name: x-release
              value: next
      backendRefs:
        - name: loans-api-v2
          port: 8080
    - backendRefs:
        - name: loans-api-v1
          port: 8080
          weight: 9
        - name: loans-api-v2
          port: 8080
          weight: 1`),
      steps: [
        'Requests that carry the header `x-release: next` match the first rule and always reach version 2.',
        'All other requests fall to the second rule, where the weights 9 and 1 add up to 10: about nine in ten go to version 1 and one in ten to version 2.',
        'To shift further, change the weights; setting the weight of version 1 to 0 ends the rollout.',
      ],
    },
    {
      title: 'A backend in another namespace',
      goal: 'Let a route in one namespace send requests to a Service that another team owns.',
      code: yaml(`# In the route (namespace reading), one backend points elsewhere:
#   backendRefs:
#     - name: members
#       namespace: accounts
#       port: 8080
apiVersion: gateway.networking.k8s.io/v1
kind: ReferenceGrant
metadata:
  name: routes-from-reading
  namespace: accounts
spec:
  from:
    - group: gateway.networking.k8s.io
      kind: HTTPRoute
      namespace: reading
  to:
    - group: ""
      kind: Service`),
      steps: [
        'Without a grant, a reference that leaves the namespace of the route is invalid, and the controller does not send traffic to that backend.',
        'The grant is created in `accounts`, the namespace of the Service, by whoever owns that namespace. The referring side cannot grant itself access.',
        '`from` describes the referrer: HTTPRoutes in `reading`. `to` describes the target kind: Services, in the core group written as an empty string.',
        'A Gateway listener that uses a certificate Secret from another namespace needs the same kind of grant, with `kind: Gateway` under `from` and `kind: Secret` under `to`.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Creating an Ingress or a route and expecting traffic',
      text: 'The API server accepts the object, `kubectl get` lists it, and nothing listens. An Ingress with an empty ADDRESS column, or a Gateway without an address, usually means that no controller is responsible: none is installed, or the class named in the resource does not exist. For the Gateway API there is an earlier failure too: without the CRDs, kubectl reports that the kind is unknown.',
    },
    {
      title: 'Using the container port in a backend',
      text: 'An Ingress backend and an HTTPRoute `backendRefs` entry name a port of the Service. If the Service maps port 80 to target port 8080, the backend port is 80.',
      wrong: yaml(`# Service site-web: port 80, targetPort 8080
backend:
  service:
    name: site-web
    port:
      number: 8080`),
      right: yaml(`backend:
  service:
    name: site-web
    port:
      number: 80`),
    },
    {
      title: 'Carrying annotations to another controller',
      text: 'An annotation with the prefix of one controller means nothing to another. After a change of controller, routing by host and path still works, because that is the common API, while rewrites, timeouts or authentication configured by annotation are silently gone. Check every annotation when migrating, or express the behavior in Gateway API fields.',
    },
    {
      title: 'Reaching for a ReferenceGrant to attach a route to a Gateway',
      text: 'Two cross-namespace relationships exist, with two mechanisms. Route to Gateway: the listener admits namespaces through `allowedRoutes`. Route to Service (or Gateway to Secret) in another namespace: the target namespace holds a ReferenceGrant. A grant in the Gateway namespace does not make a listener accept a route.',
    },
  ],
  docs: [
    doc('Kubernetes: Ingress', 'https://kubernetes.io/docs/concepts/services-networking/ingress/'),
    doc(
      'Kubernetes: Ingress controllers',
      'https://kubernetes.io/docs/concepts/services-networking/ingress-controllers/',
    ),
    doc(
      'Kubernetes: Gateway API',
      'https://kubernetes.io/docs/concepts/services-networking/gateway/',
    ),
    doc(
      'Kubernetes blog: Ingress NGINX retirement',
      'https://kubernetes.io/blog/2025/11/11/ingress-nginx-retirement/',
    ),
  ],
};

const networkPoliciesLesson: LessonSource = {
  skillId: 'k8s-network-policies',
  version: 1,
  versions: VERSIONS,
  summary:
    'How NetworkPolicies turn the open Pod network into one where each Pod accepts and opens only the connections it needs: selecting Pods, allowing sources and destinations, default-deny policies, how policies add up, and what must be installed for them to work.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'On the Pod network every Pod can reach every other Pod, in any namespace. That is convenient and, for anything beyond a demo, too open: a compromised web Pod can talk straight to every database in the cluster. A NetworkPolicy (`networking.k8s.io/v1`) restricts which connections Pods may accept and open. It works at the level of IP addresses and ports (layers 3 and 4), for TCP, UDP and SCTP. It knows nothing about HTTP paths or TLS.',
    },
    {
      kind: 'paragraph',
      text: 'The model has few rules, and all of the reasoning follows from them. First: by default a Pod is non-isolated; all connections in and out are allowed. Second: a Pod becomes isolated for a direction as soon as at least one policy selects it and lists that direction (`Ingress` or `Egress`) in `policyTypes`. Third: an isolated Pod may only take part in connections that some rule of some policy selecting it allows. Fourth: rules only allow. There are no deny rules, no priorities and no order; when several policies select a Pod, what they allow is added together.',
    },
    {
      kind: 'paragraph',
      text: 'A policy has three parts. `spec.podSelector` chooses the Pods the policy applies to, in the namespace of the policy; an empty selector `{}` means all Pods of that namespace. `policyTypes` lists the directions. `ingress` and `egress` hold the rules: each ingress rule has a `from` list of sources and a `ports` list, each egress rule a `to` list of destinations and a `ports` list. A connection is allowed by a rule if it matches one entry of `from` (or `to`) and one entry of `ports`. A part that is left out does not restrict: no `ports` means all ports, no `from` means all sources.',
    },
    {
      kind: 'list',
      items: [
        '`podSelector` alone: Pods with those labels in the namespace of the policy. Not in other namespaces.',
        '`namespaceSelector` alone: all Pods in the namespaces whose labels match.',
        '`namespaceSelector` and `podSelector` in the same list element: Pods with those labels in those namespaces. Both must hold (AND).',
        'Two separate list elements: either one is enough (OR).',
        '`ipBlock`: an address range in CIDR form, with optional `except` ranges cut out of it. Meant for addresses outside the cluster.',
      ],
    },
    {
      kind: 'paragraph',
      text: 'Isolation is per direction, and a connection has two ends. For Pod A to connect to Pod B, the egress side of A must allow it (A is not isolated for egress, or a rule allows the destination) and the ingress side of B must allow it (B is not isolated for ingress, or a rule allows the source). If either end refuses, the connection fails. Rules concern who may open a connection: the reply traffic of an allowed connection is always allowed, so a server does not need an egress rule to answer its clients.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  ui["Pod tier=ui"]
  svc["Pod tier=service"]
  data["Pod tier=data"]
  dns["CoreDNS in kube-system"]
  ui -->|"allowed: TCP 8080"| svc
  svc -->|"allowed: TCP 5432"| data
  svc -->|"allowed: UDP and TCP 53"| dns
  ui -. "denied: no rule" .-> data
  data -. "denied: no egress rule" .-> svc`,
      caption:
        'Three tiers in one namespace under default-deny policies. The ui Pod may connect to the service Pod on TCP port 8080, and the service Pod may connect to the data Pod on TCP port 5432 and to CoreDNS in kube-system on port 53. A connection from the ui Pod straight to the data Pod is denied because no rule allows it, and the data Pod cannot open a connection to the service Pod because it has no egress rule.',
    },
    {
      kind: 'note',
      tone: 'warning',
      text: 'NetworkPolicies are enforced by the network plugin of the cluster, not by the API server. With a plugin that does not implement them, a policy is accepted and stored and has no effect at all, without any warning. Before relying on a policy, make sure the cluster runs a plugin with NetworkPolicy support, and test that a connection you meant to block really fails.',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'Practice on a cluster of your own such as kind or minikube, after checking that its network plugin enforces policies (if it does not, install one that does). Start two Pods, confirm they can talk, apply a default deny, watch the connection time out, then open exactly one port again. Predict the result before each test; that habit is what the exam tasks check.',
    },
  ],
  concepts: [
    {
      term: 'Isolation per direction',
      text: 'A Pod can be isolated for ingress, for egress, for both, or for neither. Only policies that select the Pod and list the direction count. A policy with `policyTypes: [Ingress]` leaves the outgoing connections of its Pods untouched. If `policyTypes` is omitted, `Ingress` is always assumed, and `Egress` only if the policy contains egress rules; writing the field explicitly is clearer.',
    },
    {
      term: 'Default-deny policies',
      text: 'A policy that selects all Pods of a namespace, lists a direction and has no rules for it denies everything in that direction: nothing is allowed, because no rule allows anything. It is the usual starting point; further policies then open what each application needs. The opposite, a rule that is empty (`- {}`), allows everything in its direction.',
      code: yaml(`apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: deny-by-default
  namespace: lending
spec:
  podSelector: {}
  policyTypes:
    - Ingress
    - Egress`),
    },
    {
      term: 'Policies are additive',
      text: 'The connections allowed for a Pod in a direction are the union of what all policies selecting it allow. Adding a policy can only allow more, never less. So a narrow policy cannot override a broad one, and the order in which policies were created, or their names, makes no difference. To tighten access you change or remove the policy that is too broad.',
    },
    {
      term: 'Selecting a namespace by name',
      text: 'Rules select namespaces by label; there is no field for a namespace name. Kubernetes sets the label `kubernetes.io/metadata.name` on every namespace, with the name as its value and no way to change it, so a `namespaceSelector` with that label targets one specific namespace reliably. Labels that teams add themselves can be changed by anyone who may edit the namespace.',
    },
    {
      term: 'Ports and `endPort`',
      text: 'Each entry of `ports` has a `protocol` (TCP when omitted) and a `port`. With `endPort`, the entry covers the whole range from `port` to `endPort`, both included; `endPort` must not be smaller than `port`. In an ingress rule the ports are ports of the selected Pods; in an egress rule they are ports of the destination.',
    },
    {
      term: 'Egress and DNS',
      text: 'Isolating Pods for egress also blocks their DNS queries, and an application that cannot resolve a Service name fails before it ever tries the connection you allowed. Any egress default deny therefore needs a companion rule that allows port 53 over UDP and TCP to the cluster DNS, which runs as Pods labeled `k8s-app=kube-dns` in `kube-system`.',
    },
    {
      term: 'Namespaced scope',
      text: 'A NetworkPolicy lives in a namespace and selects Pods of that namespace only. There is no cluster-wide policy in this API and no way for one policy to cover all namespaces: each namespace gets its own default deny. `kubectl get networkpolicy -n <namespace>` lists them, and `kubectl describe networkpolicy <name>` prints how Kubernetes interpreted the rules, which is a quick way to check an AND against an OR.',
    },
  ],
  examples: [
    {
      title: 'Allowing one tier to reach another',
      goal: 'Let only the service tier connect to the data tier, and only on the database port.',
      code: yaml(`apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: data-from-service
  namespace: lending
spec:
  podSelector:
    matchLabels:
      tier: data
  policyTypes:
    - Ingress
  ingress:
    - from:
        - podSelector:
            matchLabels:
              tier: service
      ports:
        - protocol: TCP
          port: 5432`),
      steps: [
        'The policy applies to Pods labeled `tier=data` in `lending` and isolates them for ingress.',
        'One rule allows sources labeled `tier=service`. The selector stands alone in its element, so it means Pods in `lending`; a `tier=service` Pod in another namespace is not allowed.',
        'The rule lists TCP 5432 only. A `tier=service` Pod that tries port 22 of a data Pod is refused.',
        'A `tier=ui` Pod is refused on every port. The data Pods can still open any outgoing connection, because `Egress` is not listed.',
      ],
    },
    {
      title: 'AND or OR: one dash decides',
      goal: 'Tell apart a rule that requires a namespace and a Pod label together from a rule that accepts either.',
      code: yaml(`# Variant A: one element, both selectors (AND)
ingress:
  - from:
      - namespaceSelector:
          matchLabels:
            purpose: audit
        podSelector:
          matchLabels:
            job: exporter
---
# Variant B: two elements (OR)
ingress:
  - from:
      - namespaceSelector:
          matchLabels:
            purpose: audit
      - podSelector:
          matchLabels:
            job: exporter`),
      steps: [
        'In variant A the `from` list has one element. A source must be a Pod labeled `job=exporter` and be in a namespace labeled `purpose=audit`.',
        'In variant B the list has two elements, each starting with a dash. The first admits every Pod of every namespace labeled `purpose=audit`. The second admits Pods labeled `job=exporter` in the namespace of the policy.',
        'Variant B therefore admits far more: any Pod at all in an audit namespace. The only textual difference is the dash before `podSelector`.',
        'When unsure, apply the policy and read `kubectl describe networkpolicy`, which lists each source separately.',
      ],
    },
    {
      title: 'Default deny for egress, with DNS kept open',
      goal: 'Stop all outgoing connections of a namespace except name resolution, as a base for later allowances.',
      code: yaml(`apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: egress-dns-only
  namespace: lending
spec:
  podSelector: {}
  policyTypes:
    - Egress
  egress:
    - to:
        - namespaceSelector:
            matchLabels:
              kubernetes.io/metadata.name: kube-system
          podSelector:
            matchLabels:
              k8s-app: kube-dns
      ports:
        - protocol: UDP
          port: 53
        - protocol: TCP
          port: 53`),
      steps: [
        'The empty `podSelector` selects every Pod in `lending`, and `Egress` isolates them all for outgoing traffic.',
        'The single rule allows one destination: Pods labeled `k8s-app=kube-dns` in the namespace named `kube-system`. Both selectors share one element, so both must hold.',
        'Port 53 is listed for UDP and for TCP, since DNS uses both.',
        'Everything else outgoing is now denied. Each application then gets its own policy that allows, for example, its database; because policies are additive, those allowances simply add to this one.',
      ],
    },
    {
      title: 'Admitting an address range outside the cluster',
      goal: 'Let office machines reach an internal tool, except for one guest subnet.',
      code: yaml(`apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: tool-from-office
  namespace: lending
spec:
  podSelector:
    matchLabels:
      app: desk-tool
  policyTypes:
    - Ingress
  ingress:
    - from:
        - ipBlock:
            cidr: 172.30.0.0/16
            except:
              - 172.30.99.0/24
      ports:
        - protocol: TCP
          port: 8443`),
      steps: [
        'Sources with addresses in `172.30.0.0/16` are allowed, apart from those in `172.30.99.0/24`.',
        '`172.30.4.20` may connect to port 8443; `172.30.99.20` and `172.31.0.5` may not.',
        'Use `ipBlock` for networks outside the cluster. Pod addresses change, so Pods are selected by labels instead.',
        'Whether the Pod sees the original client address depends on how the traffic enters the cluster; a load balancer or node in between may replace it.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Assuming a created policy is an enforced policy',
      text: '`kubectl apply` succeeds and `kubectl get networkpolicy` lists the policy whether or not anything enforces it. On a cluster whose network plugin lacks NetworkPolicy support, traffic flows as before. Always test from a Pod that should be blocked.',
    },
    {
      title: 'Trying to block with a second policy',
      text: 'Because rules only allow, a policy written to "deny" some source has no power over another policy that allows it: the union still contains the source. If Pods are reachable from more places than intended, find the policy that allows too much and narrow it.',
    },
    {
      title: 'An accidental OR',
      text: 'A stray dash before `podSelector` turns "these Pods in those namespaces" into "all Pods in those namespaces, or these Pods here". The manifest is valid either way, so nothing complains.',
      wrong: yaml(`from:
  - namespaceSelector:
      matchLabels:
        purpose: audit
  - podSelector:
      matchLabels:
        job: exporter`),
      right: yaml(`from:
  - namespaceSelector:
      matchLabels:
        purpose: audit
    podSelector:
      matchLabels:
        job: exporter`),
    },
    {
      title: 'Denying egress and forgetting DNS',
      text: 'After an egress default deny, applications report that host names cannot be resolved, which looks like a DNS outage but is the policy doing its job. Allow port 53 over UDP and TCP to the cluster DNS in the same change that introduces the deny.',
    },
    {
      title: 'Allowing only one end of a connection',
      text: 'In a namespace where Pods are isolated in both directions, an ingress rule on the server is half of what is needed: the client also needs an egress rule for that destination. The reverse holds too. Replies need nothing extra, but a new connection in the opposite direction is not a reply and needs its own allowances.',
    },
  ],
  docs: [
    doc(
      'Kubernetes: Network Policies',
      'https://kubernetes.io/docs/concepts/services-networking/network-policies/',
    ),
    doc(
      'Kubernetes: declare a network policy',
      'https://kubernetes.io/docs/tasks/administer-cluster/declare-network-policy/',
    ),
    doc(
      'Kubernetes: Services, load balancing and networking',
      'https://kubernetes.io/docs/concepts/services-networking/',
    ),
  ],
};

export const networkingLessons: readonly LessonSource[] = [
  servicesLesson,
  ingressGatewayLesson,
  networkPoliciesLesson,
];
