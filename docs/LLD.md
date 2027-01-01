# 100x low-level design

## Connecting and signing in

```mermaid
sequenceDiagram
  actor Person
  participant AI as AI app
  participant MCP as MCP Worker
  participant GitHub

  AI->>MCP: First call without a token
  MCP-->>AI: 401 with sign-in details
  AI->>MCP: Register and authorize (PKCE)
  MCP-->>Person: Consent screen
  Person->>MCP: Continue
  MCP->>GitHub: Sign in, public profile only
  GitHub-->>MCP: Identity
  MCP-->>AI: Access token for this person's workspace
```

## One draft, step by step

```mermaid
sequenceDiagram
  actor Person
  participant AI as AI app
  participant Space as Workspace

  AI->>Space: start_draft(ticket)
  Space->>Space: Mask data, apply policy
  alt Blocked data found
    Space-->>AI: blocked, a person must handle it
  else Safe to share
    Space-->>AI: Masked ticket and draft_token
    AI->>AI: Write the draft
    AI->>Space: submit_draft(draft_token, text)
    Space->>Space: Check token, reject secrets, run pipeline
    Space-->>AI: Waiting for review
    AI-->>Person: Show the draft
    Person->>AI: Approve or reject
    AI->>Space: review_draft(decision)
  end
```

## Job states

```mermaid
stateDiagram-v2
  [*] --> queued
  queued --> sanitizing
  sanitizing --> blocked_pii: blocked data
  sanitizing --> enriching_mcp
  sanitizing --> failed: over token budget
  enriching_mcp --> blocked_pii
  enriching_mcp --> running
  running --> packaging
  running --> failed
  packaging --> attaching
  attaching --> ready_for_human
  attaching --> failed
  ready_for_human --> [*]: approved or rejected
```

## Workspace storage and limits

```mermaid
flowchart LR
  Call[Tool call] --> Count{Under 200 calls today?}
  Count -->|no| Refuse[Refuse]
  Count -->|yes| Load[Load the store]
  Load --> Work[Apply the rule]
  Work -->|error| Drop[Discard changes]
  Work -->|ok| Save[Save changed rows only<br/>in one transaction]
  Save --> Rows[(SQLite rows<br/>one per ticket and job)]
```

## Data model

```mermaid
erDiagram
  WORKSPACE ||--o{ TICKET : holds
  WORKSPACE ||--|{ POLICY : applies
  WORKSPACE ||--o{ AUDIT_EVENT : records
  TICKET ||--o{ AI_JOB : "has drafts"
  AI_JOB ||--o| REVIEW : "decided by"
```
