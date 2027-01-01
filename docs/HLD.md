# 100x high-level design

## System context

100x decides what AI may do on a ticket, masks private data first, and keeps a person in charge of the result.

```mermaid
flowchart LR
  Person([Manager or developer])
  AI[Your AI app]
  Demo[Public web demo]
  MCP[100x MCP connector]
  GitHub[(GitHub)]
  Review[Repository review service]

  Person --> Demo
  Person --> AI
  AI -->|tools| MCP
  MCP -->|sign in, public issues| GitHub
  Demo -->|approved run only| Review
  Review -->|public reads| GitHub
```

## Containers

One set of rules is reused in three places.

```mermaid
flowchart TB
  subgraph Rules[Shared rules in backend]
    Pipeline[Job pipeline]
    PII[Privacy sanitizer]
    Policy[Policy and audit]
  end
  subgraph Public[Public demo]
    Sandbox[Sample workspace<br/>runs inside your browser]
    Repo[Repository review page]
  end
  subgraph Edge[Cloudflare]
    Connector[MCP Worker]
    Space[(One workspace per person<br/>Durable Object)]
  end
  subgraph Product[Product foundation, runs locally]
    API[Express API]
    Clients[Web and mobile clients]
  end

  Sandbox --> Rules
  Connector --> Space --> Rules
  Clients --> API --> Rules
  Repo --> Service[Edge service and isolated reviewer]
```
