# Arsitektur dan ERD

## Diagram arsitektur

```mermaid
flowchart TD
  F[React / Vite Browser] -->|HTTPS atau HTTP lokal, JWT| G[API Gateway :8000]
  G --> A[Auth :8001]
  G --> M[Marketplace :8002]
  G --> R[Reputation :8003]
  G --> D[Moderation :8004]
  G --> N[Notification :8005]
  A --> AD[(Auth DB)]
  M --> MD[(Marketplace DB)]
  R --> RD[(Reputation DB)]
  D --> DD[(Moderation DB)]
  N --> ND[(Notification DB)]
  A -->|OTP SMTP request| N
  R -->|completed order snapshot| M
  D -->|sanction command| A
  D -->|rating summary| R
  M --> S[(Private Object Storage)]
  D --> S
  N --> SMTP[SMTP server]
  M -.->|introspection| A
  R -.->|introspection| A
  D -.->|introspection| A
  N -.->|introspection| A
```

Header `X-Gateway-Key` berbeda untuk tiap service dan `X-Internal-Key` digunakan komunikasi internal; semuanya hanya server-side. Gateway menolak segmen internal. Auth memeriksa JWT RS256 dan sesi pada request terproteksi. Backend menggunakan identity_id (bukan hanya role/account_id) untuk self transaction. Cross-service references merupakan UUID logis, bukan foreign key lintas database.

## ERD Auth (7 tabel)

```mermaid
erDiagram
    IDENTITIES ||--o{ ACCOUNTS : owns
    ACCOUNTS ||--o{ SESSIONS : opens
    SESSIONS ||--o{ USED_REFRESH_TOKENS : rotates
    IDENTITIES { string id PK
      string email UK
      string student_email UK
      string full_name
      string university
      string status
    }
    ACCOUNTS { string id PK
      string identity_id FK
      string role
      string password_hash
    }
    SESSIONS { string id PK
      string account_id FK
      string refresh_hash UK
      datetime last_seen
      boolean revoked
    }
    USED_REFRESH_TOKENS { string hash PK
      string session_id FK
    }
    CHALLENGES { string id PK
      string email
      string personal_hash
      string student_hash
      datetime expires_at
      int attempts
    }
    APPLIED_MODERATION_COMMANDS { string id PK
      json result
    }
    AUTH_OUTBOX { string id PK
      json payload
    }
```

Satu identitas bisa memiliki buyer dan merchant dengan password berbeda, tetapi unique (identity_id,role) mencegah role sama dua kali. Moderator mempunyai identitas nonstudent dan hanya dibuat lewat CLI. OTP disimpan sebagai HMAC dengan purpose/challenge, sedangkan refresh token disimpan sebagai hash.

## ERD Marketplace (11 tabel)

```mermaid
erDiagram
    PRODUCTS ||--o{ CART_ITEMS : saved
    PRODUCTS ||--o{ WISHLIST : favored
    PRODUCTS ||--o{ ORDER_ITEMS : listed
    PAYMENT_METHODS ||--o{ ORDERS : selected
    ORDERS ||--|{ ORDER_ITEMS : contains
    ORDERS ||--o{ EVIDENCE : includes
    ORDER_ITEMS ||--o{ EVIDENCE : may_include
    ORDERS ||--o{ ORDER_EVENTS : tracks
    ORDERS ||--o| DISPUTES : may_have
    PRODUCTS { string id PK
      string merchant_id
      string merchant_identity_id
      string category
      bigint price
      int available_stock
      int reserved_stock
    }
    ORDERS { string id PK
      string buyer_id
      string merchant_id
      string payment_method_id FK
      string status
      bigint total_amount
      string idempotency_key
      datetime expires_at
    }
    ORDER_ITEMS { string id PK
      string order_id FK
      string product_id FK
      int quantity
      bigint unit_price
      boolean returned
    }
    PAYMENT_METHODS { string id PK
      string merchant_id
      string method_type
    }
    CART_ITEMS { string id PK
      string buyer_id
      string product_id FK
      int quantity
    }
    WISHLIST { string id PK
      string buyer_id
      string product_id FK
    }
    EVIDENCE { string id PK
      string order_id FK
      string item_id FK
      string object_key
      string status
    }
    ORDER_EVENTS { string id PK
      string order_id FK
      string action
    }
    DISPUTES { string id PK
      string order_id FK
      string status
    }
    MERCHANT_RATINGS { string id PK
      float average_rating
      int version
    }
    MARKETPLACE_OUTBOX { string id PK
      json payload
    }
```

Harga merupakan integer rupiah. Rental dihitung per 24 jam yang dibulatkan ke atas, per unit. OrderItem menyimpan snapshot harga/nama dan kuantitas supaya perubahan produk tidak mengubah transaksi lama. Stock validation memakai CHECK constraint serta SELECT FOR UPDATE pada order dan baris produk. Stok yang ditahan dan tersedia independen; merchant hanya mengedit stok tersedia. Rental inventory kembali tersedia setelah bukti pengembalian diverifikasi. Unique (buyer_id,idempotency_key) menolak duplikasi checkout; payload hash mencegah key digunakan untuk request berbeda.

## ERD Reputation (3 tabel)

```mermaid
erDiagram
    RATING_SUMMARIES ||--o{ REVIEWS : aggregates_logically
    REVIEWS { string id PK
      string order_id
      string reviewer_id
      string reviewed_account_id
      int rating
      string review
      string status
    }
    RATING_SUMMARIES { string id PK
      float average_rating
      int review_count
      int version
    }
    REPUTATION_OUTBOX { string id PK
      json payload
    }
```

Relasi agregat ke review bersifat logis berdasarkan ID akun; review memiliki UNIQUE(order_id,reviewer_id). Agregat rating dimiliki Reputation Service, dan cache katalog dikirim melalui outbox dengan versi monoton.

## ERD Moderation (6 tabel)

```mermaid
erDiagram
    REPORTS ||--o{ REPORT_EVIDENCE : includes
    REPORTS ||--o{ REPORT_TIMELINE : records
    REPORTS ||--o{ MODERATION_COMMANDS : causes
    REPORTS { string id PK
      string reporter_id
      string reported_account_id
      string reported_identity_id
      string chronology
      string status
    }
    REPORT_EVIDENCE { string id PK
      string report_id FK
      string object_key
    }
    REPORT_TIMELINE { string id PK
      string report_id FK
      string action
      string note
    }
    MODERATION_COMMANDS { string id PK
      string report_id FK
      json payload
      string status
    }
    AUDIT_LOGS { string id PK
      string actor_name
      string actor_role
      string action
    }
    MODERATION_OUTBOX { string id PK
      json payload
    }
```

Report tanpa evidence belum masuk tahap investigasi. Command sanksi dibuat durable sebelum panggilan Auth Service. Retry memakai command ID sama sehingga Auth tidak mengulang sanksi. Audit append-only di level aplikasi; belum tamper-proof bagi administrator database.

## ERD Notification (2 tabel)

```mermaid
erDiagram
    NOTIFICATIONS { string id PK
      string account_id
      string title
      string message
      boolean is_read
      boolean hidden
      string email_status
    }
    NOTIFICATIONS_OUTBOX { string id PK
      json payload
    }
```

ID notification sama dengan event ID dari outbox. Deduplikasi di database memberikan at-least-once delivery yang aman pada penyimpanan event; SMTP sendiri dapat mengirim duplikat jika proses berhenti setelah pengiriman tetapi sebelum menyimpan status.

## State machine

```mermaid
flowchart TD
    P[pending] -->|approve + reserve| A[awaiting_payment]
    P -->|reject| REJ[rejected]
    P -->|cancel| CAN[cancelled]
    A -->|deadline passed| EXP[expired]
    A -->|upload transfer/QRIS| PS[payment_submitted]
    A -->|confirm COD| H[awaiting_handover]
    PS -->|verify accepted + allocate| H
    PS -->|reject before expiry| A
    PS -->|reject after expiry| EXP
    H -->|upload| HS[handover_submitted]
    HS -->|reject| H
    HS -->|verify secondhand| C[completed]
    HS -->|verify rental| R[rental_active]
    R -->|return evidence| RS[return_submitted]
    RS -->|more items| R
    RS -->|all returned| C
    C --> REV[review both directions]
```

Sengketa dapat menghentikan jalur normal pada status tertentu; moderator dapat resume atau membatalkan order belum allocated. Alur penyelesaian kerugian/refund setelah barang keluar memerlukan prosedur manusia; tidak ada escrow atau gateway pembayaran.

## Distributed consistency

Satu transaksi DB hanya mencakup satu database. Audit dan notifikasi ditulis ke outbox bersama perubahan bisnis, lalu worker mengirim secara retryable. Tidak ada transaksi ACID lintas database; email, cache rating, dan audit bisa tertunda. Stock dan order berada di database yang sama untuk menjaga konsistensi kuat. Semua waktu di database UTC, tampilan audit lazimnya WIB.
