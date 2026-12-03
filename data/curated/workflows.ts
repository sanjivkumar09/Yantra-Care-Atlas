import type { BusinessWorkflow } from '../../src/types/architecture';

export const BUSINESS_WORKFLOWS: BusinessWorkflow[] = [
  {
    id: 'wf-00-e2e-service-lifecycle',
    title: '0. Complete Customer Service Journey (End-to-End)',
    category: 'customer_journey',
    summary: 'Full verified lifecycle from customer app discovery, district availability & booking fee, admin dispatch, field inspection & optional parts procurement through final payment and invoice.',
    actors: [
      'Customer App',
      'Serviceability & Booking Engine',
      'Admin / District Manager',
      'Technician App',
      'Technician Parts Store',
      'Payment & Billing Engine',
      'MySQL',
      'Razorpay',
    ],
    preconditions: ['Customer signed in with verified JWT session and active district serviceability configuration'],
    steps: [
      {
        stepNumber: 1,
        title: 'Discover Services & Check District Availability',
        actor: 'Customer App',
        fromNodeId: 'app-customer-flutter',
        toNodeId: 'svc-serviceability',
        action: 'Browse service catalog, consult YANI guidance, and verify pincode/district availability before checkout',
        dataExchanged: 'Category selection, pincode, active serviceability & inspection fee',
        protocol: 'HTTPS REST',
        stateTransition: 'Browsing -> Serviceable',
        branches: [
          {
            condition: 'District or category unavailable',
            outcome: 'error',
            description: 'Returns district unavailability notice; booking creation button remains disabled.',
            verified: true,
          },
        ],
        sourceEvidence: 'Customer Flutter App — District availability & catalog pricing services',
      },
      {
        stepNumber: 2,
        title: 'Create Booking & Pay Booking Fee',
        actor: 'Booking & Payment Engine',
        fromNodeId: 'svc-booking-engine',
        toNodeId: 'ext-razorpay',
        action: 'Server snapshots pricing/fees, creates booking order, and initiates Razorpay checkout if booking fee > 0',
        dataExchanged: 'Immutable booking pricing snapshot & Razorpay orderId',
        protocol: 'HTTPS REST + Razorpay',
        stateTransition: 'Serviceable -> Booking Confirmed',
        branches: [
          {
            condition: 'Payment fails, cancelled, or callback interrupted',
            outcome: 'retry',
            description: 'Booking remains pending payment; customer uses Payment Recovery / webhook reconciliation.',
            verified: true,
          },
          {
            condition: 'Duplicate payment / webhook callback',
            outcome: 'recovered',
            description: 'MySQL row locking & idempotency prevent duplicate payment confirmation.',
            verified: true,
          },
        ],
        sourceEvidence: 'Core Backend Platform — Payment verification, billing & invoicing controllers',
      },
      {
        stepNumber: 3,
        title: 'Assign Approved Technician & Notify',
        actor: 'Admin Console & Notification Service',
        fromNodeId: 'app-admin-panel',
        toNodeId: 'app-tech-flutter',
        action: 'Admin/DM assigns active approved technician in district; backend persists assignment and sends FCM + Socket.IO alert',
        dataExchanged: 'bookingId, technicianId, booking room join authorization',
        protocol: 'Admin API + FCM + Socket.IO',
        stateTransition: 'Confirmed -> Technician Assigned',
        branches: [
          {
            condition: 'Assigned technician unavailable in district',
            outcome: 'fallback',
            description: 'Booking stays in unassigned queue or admin reassigns to another approved technician.',
            verified: true,
          },
        ],
        sourceEvidence: 'Core Backend Platform — Technician dispatch, KYC & inspection governance',
      },
      {
        stepNumber: 4,
        title: 'Field Visit, Inspection & Diagnosis',
        actor: 'Technician App',
        fromNodeId: 'app-tech-flutter',
        toNodeId: 'svc-booking-engine',
        action: 'Technician travels, streams optional live location updates, logs appliance diagnosis/photos, and prepares repair estimate',
        dataExchanged: 'Inspection findings, estimate breakdown, media references',
        protocol: 'HTTPS REST + Socket.IO',
        stateTransition: 'Assigned -> Diagnosed / Estimated',
        branches: [
          {
            condition: 'Customer declines repair estimate after inspection',
            outcome: 'cancel',
            description: 'Booking transitions to cancelled/inspection-only settlement without repair execution.',
            verified: true,
          },
        ],
        sourceEvidence: 'Technician Flutter App — Offline outbox queue & replay engine',
      },
      {
        stepNumber: 5,
        title: 'Optional Spare Parts Procurement',
        actor: 'Technician Parts Store',
        fromNodeId: 'mod-tech-store',
        toNodeId: 'svc-store-commerce',
        action: 'If replacement parts are required, approved technician checks ERP-synced catalog and places a separate technician-only store order',
        dataExchanged: 'Parts order items, ERP stock reservation & separate store payment',
        protocol: 'HTTPS REST + WSS Tunnel',
        stateTransition: 'Diagnostic Clear -> Parts Sourced (Optional)',
        branches: [
          {
            condition: 'Required spare part out of stock in ERP catalog',
            outcome: 'fallback',
            description: 'Store UI blocks checkout for out-of-stock item; job holds or sources outside store.',
            verified: true,
          },
        ],
        sourceEvidence: 'Core Backend Platform — Approved technician store & ERP WSS tunnel',
      },
      {
        stepNumber: 6,
        title: 'Service Execution & Admin Bill Finalization',
        actor: 'Technician App & Admin Engine',
        fromNodeId: 'app-tech-flutter',
        toNodeId: 'svc-payment-billing',
        action: 'Technician marks repair completed; backend finalizes authoritative bill (subtracting pre-paid booking fee) and records platform/technician split',
        dataExchanged: 'Completion proof, finalized bill total, ledger entries',
        protocol: 'HTTPS REST + MySQL TX',
        stateTransition: 'Repaired -> Bill Ready for Final Payment',
        sourceEvidence: 'Core Backend Platform — Service booking orchestration',
      },
      {
        stepNumber: 7,
        title: 'Final Payment Verification, Invoice & Closure',
        actor: 'Customer App & Billing Engine',
        fromNodeId: 'svc-payment-billing',
        toNodeId: 'db-mysql-primary',
        action: 'Customer pays remaining balance via Razorpay (or verified cash flow), backend generates immutable invoice & warranty record',
        dataExchanged: 'Payment signature verification, PDF invoice & warranty state',
        protocol: 'Razorpay + MySQL + FCM',
        stateTransition: 'Bill Ready -> Completed & Invoiced',
        sourceEvidence: 'Core Backend Platform — Payment verification, billing & invoicing controllers',
      },
    ],
    alternativeBranches: [
      {
        title: 'Booking Cancelled Before Completion',
        trigger: 'Customer or admin cancels confirmed booking',
        behavior: 'Cancellation policy checks current stage; releases technician slot and stops dispatch updates.',
        recovery: 'Refund eligibility handled according to booking fee rules.',
        verified: true,
        originStepNumber: 2,
      },
      {
        title: 'Field Offline Outbox Queue & Replay',
        trigger: 'Technician loses mobile network during inspection/completion',
        behavior: 'Actions queue locally in Hive OutboxService and replay automatically upon reconnect.',
        recovery: 'Sequential replay synchronizes job state without duplicate mutations.',
        verified: true,
        originStepNumber: 4,
      },
    ],
    sequenceMermaid: `sequenceDiagram
  participant C as Customer App
  participant API as Yantra Care API
  participant Ad as Admin Console
  participant T as Technician App
  participant ERP as Yantra ERP (Store)
  participant RZ as Razorpay
  C->>API: Check District Serviceability & Create Booking
  API->>RZ: Booking Fee Order (when > 0)
  Ad->>API: Assign Approved Technician
  API-->>T: FCM + Socket.IO Assignment
  T->>API: Inspection Findings & Estimate
  opt Spare Parts Needed
    T->>API: Tech-Only Store Order -> WSS ERP Reserve
    API->>ERP: Sync Marketplace Reservation
  end
  T->>API: Service Completed -> Finalize Bill
  C->>RZ: Pay Final Balance -> Invoice & Warranty`,
    stateMachineMermaid: `stateDiagram-v2
  [*] --> Pending
  Pending --> Confirmed: Booking Verified
  Confirmed --> Assigned: Admin Dispatches Tech
  Assigned --> InProgress: Inspection & Service
  InProgress --> Cancelled: Customer Rejects Estimate
  InProgress --> BillReady: Repair Finished
  BillReady --> Completed: Payment Verified & Invoiced`,
    status: 'verified_implemented',
    sourceRefs: [
      { repo: 'yantra-care', file: 'verified-public-capability' },
      { repo: 'yantra-care-flutter', file: 'verified-public-capability' },
      { repo: 'yantra-technician', file: 'verified-public-capability' },
    ],
    visibility: 'public',
  },
  {
    id: 'wf-00b-erp-store-commerce',
    title: 'Complete Technician Store & ERP Commerce Journey',
    category: 'erp_store',
    summary: 'End-to-end B2B spare-parts commerce isolation connecting local shopkeeper Yantra ERP inventory, eligibility control, WSS sync, technician checkout, reservation expiry, and fulfillment.',
    actors: [
      'Shopkeeper (Yantra ERP)',
      'ERP CloudConnector',
      'Core Tunnel & Store Engine',
      'Approved Technician App',
      'Payment Engine',
      'Dedicated Worker',
    ],
    preconditions: [
      'Store paired over HMAC-SHA256 WSS /tunnel/v1',
      'Customer App users explicitly blocked from Technician Store endpoints',
    ],
    steps: [
      {
        stepNumber: 1,
        title: 'Manage ERP Inventory & Enable Technician Sale',
        actor: 'Yantra ERP & Shopkeeper',
        fromNodeId: 'erp-inventory',
        toNodeId: 'erp-marketplace',
        action: 'Shopkeeper adds parts/stock in local ERP and toggles publish/eligibility for technician-only store distribution',
        dataExchanged: 'SKU, stock count, unit pricing, eligibility flag',
        protocol: 'Local Prisma MySQL',
        stateTransition: 'Internal Stock -> Tech-Eligible SKU',
        sourceEvidence: 'Yantra ERP Platform — Approved technician store & ERP WSS tunnel',
      },
      {
        stepNumber: 2,
        title: 'Synchronize Eligible Catalog over WSS Tunnel',
        actor: 'ERP CloudConnector & TunnelBroker',
        fromNodeId: 'erp-cloud-connector',
        toNodeId: 'svc-tunnel-broker',
        action: 'Cloud sends JSON-RPC catalog.sync request across outbound WSS tunnel; local ERP returns only eligible items',
        dataExchanged: 'Batched paginated catalog delta & stock snapshot',
        protocol: 'WSS JSON-RPC + HMAC',
        stateTransition: 'ERP Updated -> Cloud Catalog Synced',
        branches: [
          {
            condition: 'Shopkeeper ERP machine offline',
            outcome: 'fallback',
            description: 'Sync jobs retry with backoff (up to 3 attempts); stale tunnel status surfaced to operators.',
            verified: true,
          },
        ],
        sourceEvidence: 'Core Backend Platform — Approved technician store & ERP WSS tunnel',
      },
      {
        stepNumber: 3,
        title: 'Technician Browses Parts & Initiates Checkout',
        actor: 'Technician App (Store Module)',
        fromNodeId: 'mod-tech-store',
        toNodeId: 'svc-store-commerce',
        action: 'Approved technician selects parts into cart and submits checkout; non-technician roles rejected with HTTP 403',
        dataExchanged: 'Cart line items, delivery preference, idempotencyKey',
        protocol: 'HTTPS REST',
        stateTransition: 'Cart -> Checkout Pending Reservation',
        branches: [
          {
            condition: 'Stock insufficient at checkout check',
            outcome: 'error',
            description: 'Checkout fails immediately before charging payment.',
            verified: true,
          },
        ],
        sourceEvidence: 'Core Backend Platform — Approved technician store & ERP WSS tunnel',
      },
      {
        stepNumber: 4,
        title: 'Reserve ERP Stock (15-Min Hold) & Verify Store Payment',
        actor: 'Store Commerce & Payment Engine',
        fromNodeId: 'svc-store-commerce',
        toNodeId: 'ext-razorpay',
        action: 'Reserves stock inside local ERP via WSS RPC and initiates Razorpay checkout using encrypted store-specific credentials',
        dataExchanged: '15-minute stock lock, orderNumber, store payment verification',
        protocol: 'WSS RPC + Razorpay (Store Creds)',
        stateTransition: 'Reserved -> Paid & Confirmed',
        branches: [
          {
            condition: 'Payment unpaid after 15-minute reservation window',
            outcome: 'fallback',
            description: 'Dedicated yantra-worker reservation-expiry job cancels unpaid hold and restores ERP stock.',
            verified: true,
          },
        ],
        sourceEvidence: 'Core Backend Platform — Approved technician store & ERP WSS tunnel',
      },
      {
        stepNumber: 5,
        title: 'Shopkeeper Fulfillment, Delivery & Purchase Invoice',
        actor: 'Yantra ERP & Technician Store',
        fromNodeId: 'erp-marketplace',
        toNodeId: 'mod-tech-store',
        action: 'ERP commits marketplace order decrement, shopkeeper fulfills/dispatches order, and technician views updated order status & invoice',
        dataExchanged: 'Fulfillment status transitions, tax invoice & purchase history',
        protocol: 'WSS Tunnel + HTTPS REST',
        stateTransition: 'Paid -> Fulfilled & Invoiced',
        sourceEvidence: 'Yantra ERP Platform — Approved technician store & ERP WSS tunnel',
      },
    ],
    alternativeBranches: [
      {
        title: 'Store Payment Verification Interrupted',
        trigger: 'Technician closes Razorpay before client confirm fires',
        behavior: 'Webhook or manual payment recovery verifies capture before expiry.',
        recovery: 'Once verified before hold expiry, order transitions to confirmed.',
        verified: true,
        originStepNumber: 4,
      },
    ],
    sequenceMermaid: `sequenceDiagram
  participant SK as Shopkeeper (ERP)
  participant ERP as Yantra ERP Tunnel
  participant API as Store Engine
  participant W as Worker (Expiry)
  participant T as Technician App
  SK->>ERP: Mark Item Tech-Eligible & Set Stock
  API->>ERP: WSS JSON-RPC catalog.sync
  T->>API: Checkout (Approved Tech Only)
  API->>ERP: Reserve Stock (15-min window)
  T->>API: Complete Store Payment
  opt Unpaid > 15m
    W->>ERP: Release Stale Stock Reservation
  end
  SK->>ERP: Fulfill Order -> Status & Invoice in Tech App`,
    stateMachineMermaid: `stateDiagram-v2
  [*] --> TechEligible
  TechEligible --> SyncedCatalog: WSS catalog.sync
  SyncedCatalog --> Reserved: Tech Checkout Lock
  Reserved --> ExpiredReleased: Timeout > 15m
  Reserved --> Confirmed: Store Payment Verified
  Confirmed --> Fulfilled: ERP Order Complete`,
    status: 'verified_implemented',
    sourceRefs: [
      { repo: 'yantra-erp', file: 'verified-public-capability' },
      { repo: 'yantra-care', file: 'verified-public-capability' },
    ],
    visibility: 'public',
  },
  {
    id: 'wf-01-customer-login',
    title: '1. Customer Registration & Login',
    category: 'customer_journey',
    summary: 'Customer authenticates via Email/Password, Google Sign-In, or Phone OTP with JWT + Redis session tracking.',
    actors: ['Customer', 'Customer App', 'Yantra API (Auth)', 'MySQL', 'Redis', 'Google OAuth / SMS'],
    preconditions: ['Customer app initialized with production or dev API base URL'],
    steps: [
      {
        stepNumber: 1,
        title: 'Submit Auth Request',
        actor: 'Customer App',
        fromNodeId: 'app-customer-flutter',
        toNodeId: 'svc-auth',
        action: 'POST /api/auth/login, /api/auth/google, or /api/auth/phone/request-otp',
        dataExchanged: 'Email/password, Google ID token, or phone number',
        protocol: 'HTTPS REST',
        stateTransition: 'Unauthenticated -> Authenticating',
        sourceEvidence: 'Customer Flutter App — Authentication, JWT & role access middleware',
      },
      {
        stepNumber: 2,
        title: 'Verify Identity & Account State',
        actor: 'Auth Service',
        fromNodeId: 'svc-auth',
        toNodeId: 'db-mysql-primary',
        action: 'Validate credentials/OTP/Google token and verify users.is_active & token_version',
        dataExchanged: 'userId, role, is_active, token_version',
        protocol: 'MySQL TCP',
        stateTransition: 'Authenticating -> Verified',
        branches: [
          {
            condition: 'Invalid credentials or expired OTP',
            outcome: 'error',
            description: 'Returns HTTP 401/400; rate limiter enforces request ceilings.',
            verified: true,
          },
        ],
        sourceEvidence: 'Core Backend Platform — Authentication, JWT & role access middleware',
      },
      {
        stepNumber: 3,
        title: 'Cache Session State & Issue JWT',
        actor: 'Auth Service',
        fromNodeId: 'svc-auth',
        toNodeId: 'infra-redis',
        action: 'Cache user_sec_state:{userId} (60s TTL) and return access + refresh JWTs',
        dataExchanged: 'Access JWT, Refresh JWT, user profile',
        protocol: 'Redis RESP + HTTPS',
        stateTransition: 'Verified -> Authenticated',
        sourceEvidence: 'Core Backend Platform — Authentication, JWT & role access middleware',
      },
      {
        stepNumber: 4,
        title: 'Persist Tokens & Register FCM',
        actor: 'Customer App',
        fromNodeId: 'mod-cust-auth',
        toNodeId: 'svc-notifications',
        action: 'Save tokens in FlutterSecureStorage and PUT /api/notifications/fcm-token',
        dataExchanged: 'Secure token pair + FCM device token',
        protocol: 'HTTPS REST',
        stateTransition: 'Authenticated -> Session Active',
        sourceEvidence: 'Customer Flutter App — Authentication, JWT & role access middleware',
      },
    ],
    alternativeBranches: [
      {
        title: 'SMS Gateway Timeout on OTP',
        trigger: 'TextBee or Twilio fails to respond within 10s',
        behavior: 'OTP request returns error without creating valid session.',
        recovery: 'Customer retries OTP or uses Google Sign-In / email password.',
        verified: true,
        originStepNumber: 1,
      },
      {
        title: 'Token Revoked on Logout / Password Reset',
        trigger: 'User calls /api/auth/logout or resets password',
        behavior: 'Redis revocation list blocks reused access JWT; Socket.IO emits session_revoked.',
        recovery: 'Customer re-authenticates to obtain fresh token_version.',
        verified: true,
        originStepNumber: 3,
      },
    ],
    sequenceMermaid: `sequenceDiagram
  participant C as Customer App
  participant A as Auth Service
  participant DB as MySQL
  participant R as Redis
  C->>A: POST /api/auth/login (or /google, /phone/verify-otp)
  A->>DB: Query users (id, password_hash, is_active, token_version)
  DB-->>A: Active user record
  A->>R: SET user_sec_state:{id} (60s TTL)
  A-->>C: 200 OK (accessToken, refreshToken)
  C->>A: POST /api/notifications/fcm-token`,
    stateMachineMermaid: `stateDiagram-v2
  [*] --> Unauthenticated
  Unauthenticated --> Authenticating: Submit Credentials / OAuth / OTP
  Authenticating --> Authenticated: Verified & Active
  Authenticating --> Unauthenticated: 401 Invalid / Rate Limited
  Authenticated --> Revoked: Logout or Password Change
  Revoked --> Unauthenticated`,
    status: 'verified_implemented',
    visibility: 'public',
    sourceRefs: [{ repo: 'yantra-care', file: 'verified-public-capability' }],
  },
  {
    id: 'wf-02-service-discovery',
    title: '2. Customer Service Discovery & YANI Guidance',
    category: 'customer_journey',
    summary: 'Customer browses appliance repair categories, district pricing, and optionally consults YANI AI advisor.',
    actors: ['Customer App / Web', 'Serviceability Oracle', 'YANI Engine', 'MySQL', 'Gemini / Groq LLM'],
    preconditions: ['District selected or GPS location resolved'],
    steps: [
      {
        stepNumber: 1,
        title: 'Fetch Active District Services',
        actor: 'Customer App',
        fromNodeId: 'mod-cust-discovery',
        toNodeId: 'svc-serviceability',
        action: 'GET /api/service-areas/customer-services & /api/service/pricing',
        dataExchanged: 'district, state, applianceType',
        protocol: 'HTTPS REST',
        sourceEvidence: 'Core Backend Platform — District availability & catalog pricing services',
      },
      {
        stepNumber: 2,
        title: 'Resolve Pricing & Catalog',
        actor: 'Serviceability Oracle',
        fromNodeId: 'svc-serviceability',
        toNodeId: 'db-mysql-primary',
        action: 'Query service_catalog, service_areas, and district_service_pricing',
        dataExchanged: 'booking_charge, inspection_fee, service list',
        protocol: 'MySQL TCP',
        sourceEvidence: 'Core Backend Platform — District availability & catalog pricing services',
      },
      {
        stepNumber: 3,
        title: 'Optional YANI Repair Triage',
        actor: 'Customer App',
        fromNodeId: 'mod-cust-yani',
        toNodeId: 'svc-yani',
        action: 'POST /api/yani/chat with appliance symptom or pricing question',
        dataExchanged: 'Message text, conversationId',
        protocol: 'HTTPS / SSE',
        branches: [
          {
            condition: 'Gemini rate-limited (429) or timeout',
            outcome: 'fallback',
            description: 'yaniProvider fails over to Groq Llama 3.3, then deterministic grounded fallback.',
            verified: true,
          },
        ],
        sourceEvidence: 'Core Backend Platform — YANI AI diagnostic advisor',
      },
    ],
    alternativeBranches: [
      {
        title: 'Safety Hazard Detected in YANI',
        trigger: 'Customer mentions spark, smoke, burning smell, or shock',
        behavior: 'YANI immediately surfaces electrical safety disconnect guidance and suggests technician booking.',
        recovery: 'Customer transitions to booking form with prefilled appliance context.',
        verified: true,
        originStepNumber: 3,
      },
    ],
    sequenceMermaid: `sequenceDiagram
  participant C as Customer App
  participant S as Serviceability Oracle
  participant Y as YANI Engine
  participant DB as MySQL
  C->>S: GET /api/service-areas/customer-services
  S->>DB: Read service_catalog + district_service_pricing
  DB-->>S: Active services & fees
  S-->>C: Catalog & independent fees
  C->>Y: POST /api/yani/chat
  Y-->>C: Grounded triage + continue_booking action`,
    stateMachineMermaid: `stateDiagram-v2
  [*] --> BrowsingCatalog
  BrowsingCatalog --> TriageWithYANI: Ask Question
  TriageWithYANI --> BrowsingCatalog: Select Service
  BrowsingCatalog --> ServiceabilityCheck: Proceed to Book`,
    status: 'verified_implemented',
    visibility: 'public',
    sourceRefs: [{ repo: 'yantra-care', file: 'verified-public-capability' }],
  },
  {
    id: 'wf-03-district-serviceability',
    title: '3. District Service Availability Gate',
    category: 'customer_journey',
    summary: 'Validates whether doorstep repair is active in the customer’s district/pincode before allowing booking.',
    actors: ['Customer App / Web', 'Location Resolver', 'Serviceability Service', 'MySQL'],
    preconditions: ['Customer enters address, pincode, or GPS coordinates'],
    steps: [
      {
        stepNumber: 1,
        title: 'Check District / Pincode Serviceability',
        actor: 'Customer App',
        fromNodeId: 'mod-cust-discovery',
        toNodeId: 'svc-serviceability',
        action: 'POST /api/serviceability/check with district/state/pincode',
        dataExchanged: 'district, state, pincode, applianceType',
        protocol: 'HTTPS REST',
        sourceEvidence: 'Core Backend Platform — District availability & catalog pricing services',
      },
      {
        stepNumber: 2,
        title: 'Evaluate Active Districts (Raigarh / Raipur)',
        actor: 'Serviceability Service',
        fromNodeId: 'svc-serviceability',
        toNodeId: 'db-mysql-primary',
        action: 'Check service_areas & district_service_availability',
        dataExchanged: 'bookingAllowed flag, district_id',
        protocol: 'MySQL TCP',
        branches: [
          {
            condition: 'District inactive or retired (e.g. Bilaspur/Jaipur)',
            outcome: 'fallback',
            description: 'Returns bookingAllowed: false; web routes for retired cities return /api/retired-location.',
            verified: true,
          },
        ],
        sourceEvidence: 'Core Backend Platform — District availability & catalog pricing services',
      },
      {
        stepNumber: 3,
        title: 'Log Demand if Unserviceable',
        actor: 'Customer App',
        fromNodeId: 'mod-cust-discovery',
        toNodeId: 'svc-serviceability',
        action: 'POST /api/service-areas/log-demand when location is outside active coverage',
        dataExchanged: 'Requested district, pincode, appliance',
        protocol: 'HTTPS REST',
        sourceEvidence: 'Customer Flutter App — Verified implementation capability',
      },
    ],
    alternativeBranches: [
      {
        title: 'Service Unavailable in District',
        trigger: 'bookingAllowed === false',
        behavior: 'Booking submission is blocked both in UI and server-side createBooking().',
        recovery: 'Customer logs demand for expansion tracking or switches address to an active district.',
        verified: true,
        originStepNumber: 2,
      },
    ],
    sequenceMermaid: `sequenceDiagram
  participant C as Customer App
  participant S as Serviceability Service
  participant DB as MySQL
  C->>S: POST /api/serviceability/check
  S->>DB: Query service_areas & district_service_availability
  alt District Active
    S-->>C: bookingAllowed=true, bookingCharge, inspectionFee
  else District Unserviceable
    S-->>C: bookingAllowed=false
    C->>S: POST /api/service-areas/log-demand
  end`,
    stateMachineMermaid: `stateDiagram-v2
  [*] --> CheckingLocation
  CheckingLocation --> Serviceable: Active District
  CheckingLocation --> Unserviceable: Inactive / Retired District
  Unserviceable --> DemandLogged: Log Demand`,
    status: 'verified_implemented',
    visibility: 'public',
    sourceRefs: [{ repo: 'yantra-care', file: 'verified-public-capability' }],
  },
  {
    id: 'wf-04-booking-creation',
    title: '4. Customer Booking Creation',
    category: 'customer_journey',
    summary: 'Creates a service booking with idempotency protection and server-snapshotted booking_charge and inspection_fee.',
    actors: ['Customer App', 'Booking Engine', 'Serviceability Oracle', 'MySQL', 'Notification Service'],
    preconditions: ['Customer authenticated', 'Location verified serviceable'],
    steps: [
      {
        stepNumber: 1,
        title: 'Submit Booking Request',
        actor: 'Customer App',
        fromNodeId: 'mod-cust-booking',
        toNodeId: 'svc-booking-engine',
        action: 'POST /api/bookings with appliance, issue, address, slot, and idempotency key',
        dataExchanged: 'Booking payload + Idempotency-Key',
        protocol: 'HTTPS REST',
        stateTransition: 'Draft -> Validating',
        sourceEvidence: 'Core Backend Platform — Service booking orchestration',
      },
      {
        stepNumber: 2,
        title: 'Compute Authoritative Pricing',
        actor: 'Booking Engine',
        fromNodeId: 'svc-booking-engine',
        toNodeId: 'svc-serviceability',
        action: 'Call getServicePricing() — rejects if !bookingAllowed (no silent ₹20 fallback)',
        dataExchanged: 'booking_charge, inspection_fee',
        protocol: 'In-process Service Call',
        branches: [
          {
            condition: 'Duplicate request with same idempotency key',
            outcome: 'recovered',
            description: 'Returns existing booking without creating duplicate row.',
            verified: true,
          },
        ],
        sourceEvidence: 'Core Backend Platform — Payment verification, billing & invoicing controllers',
      },
      {
        stepNumber: 3,
        title: 'Persist Booking Snapshot',
        actor: 'Booking Engine',
        fromNodeId: 'svc-booking-engine',
        toNodeId: 'db-mysql-primary',
        action: 'INSERT INTO bookings with snapshotted booking_charge, inspection_fee, total_booking_amount',
        dataExchanged: 'bookingId, orderId (YC-ORD-...)',
        protocol: 'MySQL TCP',
        stateTransition: 'Validating -> Pending Payment / Created',
        sourceEvidence: 'Core Backend Platform — Service booking orchestration',
      },
      {
        stepNumber: 4,
        title: 'Notify Admin & Customer',
        actor: 'Notification Service',
        fromNodeId: 'svc-booking-engine',
        toNodeId: 'svc-notifications',
        action: 'Emit booking creation notification & Socket.IO admin update',
        dataExchanged: 'Notification record + FCM push',
        protocol: 'FCM / Socket.IO',
        sourceEvidence: 'Core Backend Platform — Multi-channel push & SMS notifications',
      },
    ],
    alternativeBranches: [
      {
        title: 'Booking Cancellation',
        trigger: 'Customer calls POST /api/bookings/:id/cancel',
        behavior: 'Server computes cancellation_fee authoritatively (ignoring any client fee) and transitions booking to cancelled; monotonic guard blocks future final payment.',
        recovery: 'Refund initiated via Razorpay if eligible.',
        verified: true,
      },
    ],
    sequenceMermaid: `sequenceDiagram
  participant C as Customer App
  participant B as Booking Engine
  participant S as Serviceability Oracle
  participant DB as MySQL
  C->>B: POST /api/bookings (with idempotency key)
  B->>S: getServicePricing(district, appliance)
  S-->>B: booking_charge, inspection_fee
  B->>DB: INSERT bookings (status=pending)
  DB-->>B: bookingId, orderId
  B-->>C: 201 Created { bookingId, amountPayableNow }`,
    stateMachineMermaid: `stateDiagram-v2
  [*] --> PendingPayment
  PendingPayment --> Confirmed: Booking Fee Paid
  PendingPayment --> Cancelled: Customer Cancels
  Confirmed --> Assigned: Technician Assigned
  Assigned --> Completed: Repair & Final Bill Paid`,
    status: 'verified_implemented',
    visibility: 'public',
    sourceRefs: [{ repo: 'yantra-care', file: 'verified-public-capability' }],
  },
  {
    id: 'wf-05-tech-assignment',
    title: '5. Technician Assignment & Dispatch',
    category: 'technician_operations',
    summary: 'Admin or District Manager assigns an active, approved technician to a confirmed booking.',
    actors: ['Admin / DM', 'Admin API', 'Booking Engine', 'MySQL', 'Socket.IO', 'Technician App'],
    preconditions: ['Booking confirmed', 'Technician active & registration_status == approved'],
    steps: [
      {
        stepNumber: 1,
        title: 'Select Eligible Technician',
        actor: 'Admin Console',
        fromNodeId: 'app-admin-panel',
        toNodeId: 'svc-admin-api',
        action: 'Assign or reassign booking via /api/inspection/assign or [Admin API]',
        dataExchanged: 'bookingId, technicianId',
        protocol: 'HTTPS REST',
        branches: [
          {
            condition: 'No available approved technician in district',
            outcome: 'error',
            description: 'Booking remains in unassigned confirmed queue; admin can reassign later.',
            verified: true,
          },
        ],
        sourceEvidence: 'Core Backend Platform — Technician dispatch, KYC & inspection governance',
      },
      {
        stepNumber: 2,
        title: 'Persist Assignment & Audit',
        actor: 'Booking Engine',
        fromNodeId: 'svc-booking-engine',
        toNodeId: 'db-mysql-primary',
        action: 'UPDATE bookings SET technician_id = ?, status = assigned',
        dataExchanged: 'Updated booking row',
        protocol: 'MySQL TCP',
        stateTransition: 'Confirmed -> Assigned',
        sourceEvidence: 'Core Backend Platform — Technician dispatch, KYC & inspection governance',
      },
      {
        stepNumber: 3,
        title: 'Push Alert & Enable Live Rooms',
        actor: 'Notification Service & Socket.IO',
        fromNodeId: 'svc-notifications',
        toNodeId: 'app-tech-flutter',
        action: 'Send FCM job alert and authorize technician to join booking room',
        dataExchanged: 'Assignment push + booking room authorization',
        protocol: 'FCM + Socket.IO',
        sourceEvidence: 'Core Backend Platform — Authenticated Socket.IO real-time service',
      },
    ],
    alternativeBranches: [
      {
        title: 'Technician Unavailable / Reassignment',
        trigger: 'Assigned technician unavailable or reschedule requested',
        behavior: 'Admin invokes POST /api/inspection/reassign to transfer job to another approved technician.',
        recovery: 'Previous technician loses booking room access on next check; new technician receives FCM alert.',
        verified: true,
        originStepNumber: 1,
      },
    ],
    sequenceMermaid: `sequenceDiagram
  participant Ad as Admin Console
  participant API as Yantra API
  participant DB as MySQL
  participant FCM as Firebase FCM
  participant T as Technician App
  Ad->>API: POST /api/inspection/assign
  API->>DB: Verify approved technician & UPDATE bookings
  API->>FCM: Send assignment push to technician FCM token
  FCM-->>T: New Job Assigned notification
  T->>API: GET /api/technicians/my-bookings`,
    stateMachineMermaid: `stateDiagram-v2
  [*] --> Confirmed
  Confirmed --> Assigned: Admin Assigns Approved Tech
  Assigned --> Reassigned: Admin Reassigns
  Reassigned --> Assigned
  Assigned --> Inspecting: Tech Starts Inspection`,
    status: 'verified_implemented',
    visibility: 'public',
    sourceRefs: [{ repo: 'yantra-care', file: 'verified-public-capability' }],
  },
  {
    id: 'wf-06-tech-inspection',
    title: '6. Technician Inspection & Diagnosis',
    category: 'technician_operations',
    summary: 'Assigned technician arrives on-site, streams GPS, captures photos/videos/voice note/signature, and submits diagnosis.',
    actors: ['Technician App', 'Socket.IO', 'Booking/Inspection Engine', 'Multer Storage', 'MySQL'],
    preconditions: ['Technician assigned & approved'],
    steps: [
      {
        stepNumber: 1,
        title: 'Stream Live En-Route Location',
        actor: 'Technician App',
        fromNodeId: 'mod-tech-jobs',
        toNodeId: 'rt-socketio',
        action: 'Emit updateLocation over Socket.IO; broadcasted as techLocationUpdate to booking room',
        dataExchanged: 'bookingId, lat, lng',
        protocol: 'Socket.IO WSS',
        sourceEvidence: 'Core Backend Platform — Authenticated Socket.IO real-time service',
      },
      {
        stepNumber: 2,
        title: 'Submit Multimedia Inspection',
        actor: 'Technician App',
        fromNodeId: 'mod-tech-jobs',
        toNodeId: 'svc-booking-engine',
        action: 'POST /api/technicians/my-bookings/:bookingId/inspection (photos, videos, voice_note, signature)',
        dataExchanged: 'Multipart form-data (up to 50MB per file, SVG blocked)',
        protocol: 'HTTPS Multipart',
        stateTransition: 'Assigned -> Inspected',
        branches: [
          {
            condition: 'Network unavailable at customer premises',
            outcome: 'retry',
            description: 'Enqueues in Hive OutboxService and syncs automatically on reconnect.',
            verified: true,
          },
        ],
        sourceEvidence: 'Core Backend Platform — Technician dispatch, KYC & inspection governance',
      },
      {
        stepNumber: 3,
        title: 'Admin / DM Inspection Review',
        actor: 'Admin Console',
        fromNodeId: 'app-admin-panel',
        toNodeId: 'svc-booking-engine',
        action: 'Approve inspection (/api/inspection/approve) or request reinspection',
        dataExchanged: 'Approval status & estimate',
        protocol: 'HTTPS REST',
        sourceEvidence: 'Core Backend Platform — Technician dispatch, KYC & inspection governance',
      },
    ],
    alternativeBranches: [
      {
        title: 'Re-inspection Requested',
        trigger: 'Admin calls POST /api/inspection/request-reinspection',
        behavior: 'Technician receives notification to capture clearer diagnosis media.',
        recovery: 'Technician resubmits inspection payload.',
        verified: true,
        originStepNumber: 3,
      },
    ],
    sequenceMermaid: `sequenceDiagram
  participant T as Technician App
  participant S as Socket.IO
  participant C as Customer App
  participant API as Yantra API
  participant DB as MySQL
  T->>S: emit updateLocation
  S-->>C: techLocationUpdate (booking room)
  T->>API: POST /api/technicians/my-bookings/:id/inspection
  API->>DB: Save diagnosis & media paths
  API-->>T: 200 OK`,
    stateMachineMermaid: `stateDiagram-v2
  [*] --> Assigned
  Assigned --> Inspecting: Start Inspection
  Inspecting --> Submitted: Upload Photos/Notes
  Submitted --> Approved: Admin Approves
  Submitted --> ReinspectionRequired: Admin Rejects`,
    status: 'verified_implemented',
    visibility: 'public',
    sourceRefs: [{ repo: 'yantra-care', file: 'verified-public-capability' }],
  },
  {
    id: 'wf-07-service-completion',
    title: '7. Service Completion & Bill Finalization',
    category: 'technician_operations',
    summary: 'Repair finishes, admin finalizes authoritative final_bill_amount, and booking moves to ready-for-payment / completed.',
    actors: ['Technician App', 'Admin Console', 'Billing Controller', 'MySQL', 'Customer App'],
    preconditions: ['Inspection approved and repair work finished'],
    steps: [
      {
        stepNumber: 1,
        title: 'Admin Finalizes Customer Bill',
        actor: 'Admin Console',
        fromNodeId: 'app-admin-panel',
        toNodeId: 'svc-payment-billing',
        action: 'POST /api/billing/finalize/:bookingId setting authoritative final_bill_amount',
        dataExchanged: 'Line items, labor, parts, final_bill_amount',
        protocol: 'HTTPS REST',
        stateTransition: 'Repair In Progress -> Bill Finalized',
        sourceEvidence: 'Core Backend Platform — Payment verification, billing & invoicing controllers',
      },
      {
        stepNumber: 2,
        title: 'Technician Displays Final Bill',
        actor: 'Technician App',
        fromNodeId: 'mod-tech-billing',
        toNodeId: 'svc-payment-billing',
        action: 'GET /api/billing/:bookingId and present payment options (Razorpay / QR / Cash)',
        dataExchanged: 'Finalized bill breakdown',
        protocol: 'HTTPS REST',
        sourceEvidence: 'Technician Flutter App — Verified implementation capability',
      },
      {
        stepNumber: 3,
        title: 'Mark Booking Completed on Settlement',
        actor: 'Payment Engine',
        fromNodeId: 'svc-payment-billing',
        toNodeId: 'db-mysql-primary',
        action: 'Confirm payment and update bookings.status = completed & paid_at',
        dataExchanged: 'final_cost, paid_at, status=completed',
        protocol: 'MySQL TCP',
        stateTransition: 'Bill Finalized -> Completed',
        sourceEvidence: 'Core Backend Platform — Payment verification, billing & invoicing controllers',
      },
    ],
    alternativeBranches: [
      {
        title: 'Final Bill Missing (NULL)',
        trigger: 'Client calls create-checkout-session before admin finalizes bill',
        behavior: 'Server fails closed — never falls back to estimated_cost.',
        recovery: 'Admin finalizes bill first, then customer initiates checkout.',
        verified: true,
        originStepNumber: 1,
      },
    ],
    sequenceMermaid: `sequenceDiagram
  participant Ad as Admin Console
  participant B as Billing Engine
  participant DB as MySQL
  participant T as Technician App
  Ad->>B: POST /api/billing/finalize/:bookingId
  B->>DB: UPDATE bookings SET final_bill_amount = ?
  T->>B: GET /api/billing/:bookingId
  B-->>T: Authoritative final bill`,
    stateMachineMermaid: `stateDiagram-v2
  [*] --> RepairInProgress
  RepairInProgress --> BillFinalized: Admin Finalizes Bill
  BillFinalized --> Completed: Payment Verified`,
    status: 'verified_implemented',
    visibility: 'public',
    sourceRefs: [{ repo: 'yantra-care', file: 'verified-public-capability' }],
  },
  {
    id: 'wf-08-customer-payment',
    title: '8. Customer Payment (Booking Fee & Final Bill)',
    category: 'payments_billing',
    summary: 'Server-authoritative Razorpay checkout with HMAC verification and 25%/75% platform/technician split.',
    actors: ['Customer App', 'Payment Engine', 'Razorpay', 'MySQL'],
    preconditions: ['Booking created with booking_charge or finalized final_bill_amount'],
    steps: [
      {
        stepNumber: 1,
        title: 'Create Server-Authoritative Razorpay Order',
        actor: 'Customer App',
        fromNodeId: 'mod-cust-payment',
        toNodeId: 'svc-payment-billing',
        action: 'POST /api/payments/booking/:bookingId/order or /api/payments/create-checkout-session',
        dataExchanged: 'bookingId (server reads booking_charge or final_bill_amount)',
        protocol: 'HTTPS REST',
        sourceEvidence: 'Core Backend Platform — Payment verification, billing & invoicing controllers',
      },
      {
        stepNumber: 2,
        title: 'Razorpay Order Creation',
        actor: 'Payment Engine',
        fromNodeId: 'svc-payment-billing',
        toNodeId: 'ext-razorpay',
        action: 'Create Razorpay order with server amount',
        dataExchanged: 'razorpayOrderId, amount, keyId',
        protocol: 'HTTPS REST',
        sourceEvidence: 'Core Backend Platform — Payment verification, billing & invoicing controllers',
      },
      {
        stepNumber: 3,
        title: 'Customer Completes Razorpay SDK Checkout',
        actor: 'Customer App',
        fromNodeId: 'mod-cust-payment',
        toNodeId: 'ext-razorpay',
        action: 'Open Razorpay native/web checkout and receive paymentId + signature',
        dataExchanged: 'razorpay_payment_id, razorpay_signature',
        protocol: 'Razorpay SDK',
        sourceEvidence: 'Customer Flutter App — Payment verification, billing & invoicing controllers',
      },
      {
        stepNumber: 4,
        title: 'Verify HMAC & Execute Idempotent Settlement',
        actor: 'Payment Engine',
        fromNodeId: 'svc-payment-billing',
        toNodeId: 'db-mysql-primary',
        action: 'Verify HMAC signature and run executeIdempotentPayment() under SELECT ... FOR UPDATE',
        dataExchanged: 'Payment row (25% commission, 75% technician_amount) & updated booking status',
        protocol: 'MySQL ACID Transaction',
        stateTransition: 'Pending -> Paid / Confirmed / Completed',
        sourceEvidence: 'Core Backend Platform — Payment verification, billing & invoicing controllers',
      },
    ],
    alternativeBranches: [
      {
        title: 'Duplicate Payment Callback',
        trigger: 'App verify and Razorpay webhook run concurrently',
        behavior: 'SELECT ... FOR UPDATE and webhook_events deduplicate cleanly without double credit.',
        recovery: 'Both callers receive idempotent success.',
        verified: true,
        originStepNumber: 4,
      },
    ],
    sequenceMermaid: `sequenceDiagram
  participant C as Customer App
  participant P as Payment Engine
  participant R as Razorpay
  participant DB as MySQL
  C->>P: POST /api/payments/create-checkout-session
  P->>DB: Read final_bill_amount
  P->>R: Create Order
  R-->>C: Checkout UI
  C->>P: POST /api/payments/confirm-session (signature)
  P->>P: Verify HMAC timingSafeEqual
  P->>DB: SELECT ... FOR UPDATE -> Insert Payment -> Update Booking`,
    stateMachineMermaid: `stateDiagram-v2
  [*] --> OrderCreated
  OrderCreated --> CheckoutOpen
  CheckoutOpen --> VerifiedPaid: HMAC Valid & Row Locked
  CheckoutOpen --> PendingRecovery: App Closed / Network Drop`,
    status: 'verified_implemented',
    visibility: 'public',
    sourceRefs: [{ repo: 'yantra-care', file: 'verified-public-capability' }],
  },
  {
    id: 'wf-09-payment-recovery',
    title: '9. Payment Verification & Recovery',
    category: 'payments_billing',
    summary: 'Recovers interrupted checkouts via Payment Recovery screen, /api/payments/reconcile, and raw-body Razorpay webhooks.',
    actors: ['Customer App', 'Payment Engine', 'Razorpay Webhook', 'MySQL'],
    preconditions: ['Customer initiated Razorpay checkout but app crashed or network dropped before /verify'],
    steps: [
      {
        stepNumber: 1,
        title: 'Raw-Body Webhook Arrival',
        actor: 'Razorpay',
        fromNodeId: 'ext-razorpay',
        toNodeId: 'svc-payment-billing',
        action: 'POST /api/payments/webhook (mounted with express.raw before express.json)',
        dataExchanged: 'Razorpay event payload + X-Razorpay-Signature',
        protocol: 'HTTPS Webhook',
        sourceEvidence: 'Core Backend Platform — Verified implementation capability',
      },
      {
        stepNumber: 2,
        title: 'Client Manual / Auto Reconciliation',
        actor: 'Customer App',
        fromNodeId: 'mod-cust-payment',
        toNodeId: 'svc-payment-billing',
        action: 'PaymentRecoveryScreen triggers POST /api/payments/reconcile',
        dataExchanged: 'bookingId / orderId',
        protocol: 'HTTPS REST',
        sourceEvidence: 'Customer Flutter App — Payment verification, billing & invoicing controllers',
      },
      {
        stepNumber: 3,
        title: 'Query Gateway & Heal Booking State',
        actor: 'Payment Engine',
        fromNodeId: 'svc-payment-billing',
        toNodeId: 'db-mysql-primary',
        action: 'Fetch order status from Razorpay, record webhook_events / booking_recoveries, and finalize payment',
        dataExchanged: 'Reconciled payment & booking status',
        protocol: 'HTTPS + MySQL TCP',
        stateTransition: 'Pending -> Reconciled & Paid',
        sourceEvidence: 'Core Backend Platform — Payment verification, billing & invoicing controllers',
      },
    ],
    alternativeBranches: [
      {
        title: 'Payment Failed at Gateway',
        trigger: 'Razorpay reports failed/cancelled payment',
        behavior: 'Booking stays unpaid/pending without corrupting state; customer can re-attempt checkout.',
        recovery: 'Retry order creation cleanly.',
        verified: true,
        originStepNumber: 3,
      },
    ],
    sequenceMermaid: `sequenceDiagram
  participant C as Payment Recovery UI
  participant R as Razorpay
  participant P as Payment Engine
  participant DB as MySQL
  R->>P: POST /api/payments/webhook (raw body + HMAC)
  P->>DB: Deduplicate webhook_events & settle payment
  C->>P: POST /api/payments/reconcile
  P->>R: Fetch authoritative order payment status
  P-->>C: Recovered payment confirmation`,
    stateMachineMermaid: `stateDiagram-v2
  [*] --> Interrupted
  Interrupted --> Reconciling: Webhook or /reconcile
  Reconciling --> Paid: Captured at Razorpay
  Reconciling --> RetryCheckout: Failed / Unpaid`,
    status: 'verified_implemented',
    visibility: 'public',
    sourceRefs: [{ repo: 'yantra-care', file: 'verified-public-capability' }],
  },
  {
    id: 'wf-10-invoice-generation',
    title: '10. Invoice & Warranty Certificate Generation',
    category: 'payments_billing',
    summary: 'Generates downloadable PDF service invoices, store order invoices, and warranty certificates via PDFKit.',
    actors: ['Customer / Technician App', 'Billing / PDF Service', 'MySQL'],
    preconditions: ['Booking completed/finalized or warranty active'],
    steps: [
      {
        stepNumber: 1,
        title: 'Request PDF Document',
        actor: 'Customer App',
        fromNodeId: 'mod-cust-booking',
        toNodeId: 'svc-payment-billing',
        action: 'GET /api/bookings/track/:orderId/invoice or /api/products/warranties/:id/certificate',
        dataExchanged: 'orderId / warrantyId + Bearer or doc_download token',
        protocol: 'HTTPS GET',
        sourceEvidence: 'Core Backend Platform — Authentication, JWT & role access middleware',
      },
      {
        stepNumber: 2,
        title: 'Render PDF Stream',
        actor: 'PDF Service',
        fromNodeId: 'svc-payment-billing',
        toNodeId: 'db-mysql-primary',
        action: 'Query booking/payment/order items and stream generated PDF via PDFKit',
        dataExchanged: 'application/pdf binary stream',
        protocol: 'HTTPS Stream',
        sourceEvidence: 'Core Backend Platform — Payment verification, billing & invoicing controllers',
      },
    ],
    alternativeBranches: [
      {
        title: 'Invalid Document Token Scope',
        trigger: 'Query token used on non-download endpoint or mismatched path',
        behavior: 'authMiddleware rejects with 401/403.',
        recovery: 'Request fresh short-lived doc_download token.',
        verified: true,
      },
    ],
    sequenceMermaid: `sequenceDiagram
  participant C as Client App
  participant A as Auth + Billing
  participant DB as MySQL
  C->>A: GET /api/orders/:id/invoice
  A->>DB: Fetch order & payment details
  A-->>C: application/pdf stream`,
    stateMachineMermaid: `stateDiagram-v2
  [*] --> Requested
  Requested --> Authorized: Valid JWT / doc_download
  Authorized --> Streamed: PDFKit Render Complete`,
    status: 'verified_implemented',
    visibility: 'public',
    sourceRefs: [{ repo: 'yantra-care', file: 'verified-public-capability' }],
  },
  {
    id: 'wf-11-customer-support',
    title: '11. Customer Support Tickets & AI Triage',
    category: 'customer_journey',
    summary: 'Customers open support tickets, exchange messages in authenticated ticket rooms, or get instant AI support.',
    actors: ['Customer App', 'Support Service', 'Socket.IO', 'MySQL'],
    preconditions: ['Authenticated customer session'],
    steps: [
      {
        stepNumber: 1,
        title: 'Create Support Ticket',
        actor: 'Customer App',
        fromNodeId: 'mod-cust-support',
        toNodeId: 'svc-support',
        action: 'POST /api/support/tickets',
        dataExchanged: 'Subject, category, bookingId, message',
        protocol: 'HTTPS REST',
        sourceEvidence: 'Core Backend Platform — Customer support & ticket channels',
      },
      {
        stepNumber: 2,
        title: 'Join Support Ticket Socket Room',
        actor: 'Customer App & Admin',
        fromNodeId: 'mod-cust-support',
        toNodeId: 'rt-socketio',
        action: 'Emit joinSupportTicket; server verifies ticket ownership in MySQL',
        dataExchanged: 'ticketId',
        protocol: 'Socket.IO WSS',
        sourceEvidence: 'Core Backend Platform — Authenticated Socket.IO real-time service',
      },
      {
        stepNumber: 3,
        title: 'Admin Replies & Resolves Ticket',
        actor: 'Admin Console',
        fromNodeId: 'app-admin-panel',
        toNodeId: 'svc-support',
        action: 'POST /api/support/tickets/:id/replies & PATCH /api/support/admin/tickets/:id/status',
        dataExchanged: 'Reply text, status=resolved',
        protocol: 'HTTPS REST',
        sourceEvidence: 'Core Backend Platform — Customer support & ticket channels',
      },
    ],
    alternativeBranches: [
      {
        title: 'Unauthorized Room Join',
        trigger: 'User attempts joinSupportTicket for another customer’s ticket',
        behavior: 'canJoinSupportTicket returns false and blocks room subscription.',
        recovery: 'Only ticket owner or admin/staff can subscribe.',
        verified: true,
        originStepNumber: 2,
      },
    ],
    sequenceMermaid: `sequenceDiagram
  participant C as Customer App
  participant S as Support Service
  participant IO as Socket.IO
  participant Ad as Admin Console
  C->>S: POST /api/support/tickets
  C->>IO: joinSupportTicket(ticketId)
  Ad->>S: POST /api/support/tickets/:id/replies
  S-->>C: Reply persisted & pushed`,
    stateMachineMermaid: `stateDiagram-v2
  [*] --> Open
  Open --> InProgress: Admin Reply
  InProgress --> Resolved: Admin Closes Ticket`,
    status: 'verified_implemented',
    visibility: 'public',
    sourceRefs: [{ repo: 'yantra-care', file: 'verified-public-capability' }],
  },
  {
    id: 'wf-12-tech-onboarding',
    title: '12. Technician Onboarding, KYC & TEMS Approval',
    category: 'technician_operations',
    summary: 'New technician registers, submits KYC docs, waits at approval gate, and gains job/store access upon TEMS approval.',
    actors: ['Technician App', 'Technician/KYC Service', 'TEMS Admin', 'MySQL', 'Notifications'],
    preconditions: ['Valid phone/email & KYC identity documents'],
    steps: [
      {
        stepNumber: 1,
        title: 'Public Technician Registration',
        actor: 'Technician App',
        fromNodeId: 'mod-tech-onboarding',
        toNodeId: 'svc-technician-ops',
        action: 'POST /api/technicians/register (Zod validated)',
        dataExchanged: 'Name, phone, district, skills',
        protocol: 'HTTPS REST',
        stateTransition: 'New -> Pending KYC',
        sourceEvidence: 'Core Backend Platform — Technician dispatch, KYC & inspection governance',
      },
      {
        stepNumber: 2,
        title: 'Submit KYC Documents',
        actor: 'Technician App',
        fromNodeId: 'mod-tech-onboarding',
        toNodeId: 'svc-technician-ops',
        action: 'POST /api/kyc/submit with Aadhaar front/back images',
        dataExchanged: 'Multipart KYC images',
        protocol: 'HTTPS Multipart',
        stateTransition: 'Pending KYC -> Under Review',
        sourceEvidence: 'Technician Flutter App — Technician dispatch, KYC & inspection governance',
      },
      {
        stepNumber: 3,
        title: 'TEMS / Admin Approval',
        actor: 'TEMS Console',
        fromNodeId: 'app-tems',
        toNodeId: 'svc-technician-ops',
        action: 'PATCH /api/kyc/:id/approve & technician approval; writes technician_audit_logs',
        dataExchanged: 'registration_status = approved, is_active = 1',
        protocol: 'HTTPS REST',
        stateTransition: 'Under Review -> Approved',
        sourceEvidence: 'Core Backend Platform — Technician dispatch, KYC & inspection governance',
      },
    ],
    alternativeBranches: [
      {
        title: 'Unapproved Technician Attempts Job or Store Access',
        trigger: 'Pending technician calls /api/technicians/my-bookings or /store/*',
        behavior: 'requireApprovedTechnician middleware returns 403; app routes to WaitingForApprovalScreen.',
        recovery: 'Technician completes KYC and awaits TEMS approval.',
        verified: true,
        originStepNumber: 3,
      },
    ],
    sequenceMermaid: `sequenceDiagram
  participant T as Technician App
  participant API as Technician & KYC API
  participant TEMS as TEMS Admin
  participant DB as MySQL
  T->>API: POST /api/technicians/register
  T->>API: POST /api/kyc/submit
  Note over T: Blocked at WaitingForApprovalScreen
  TEMS->>API: PATCH /api/kyc/:id/approve
  API->>DB: UPDATE technicians SET registration_status='approved'
  API-->>T: Full job & technician-store access unlocked`,
    stateMachineMermaid: `stateDiagram-v2
  [*] --> PendingReview
  PendingReview --> Approved: TEMS Approves KYC
  PendingReview --> Rejected: TEMS Rejects KYC
  Rejected --> PendingReview: Resubmit Profile/KYC`,
    status: 'verified_implemented',
    visibility: 'public',
    sourceRefs: [{ repo: 'yantra-care', file: 'verified-public-capability' }],
  },
  {
    id: 'wf-13-erp-onboarding',
    title: '13. Yantra ERP Onboarding & WSS Tunnel Pairing',
    category: 'erp_store',
    summary: 'Shopkeeper registers ERP store, exchanges scoped enrollment ticket or pairing token for AES-GCM credentials, and connects outbound WSS.',
    actors: ['Yantra ERP', 'Admin Console', 'Store Registry', 'TunnelBroker', 'MySQL'],
    preconditions: ['STORE_CREDENTIALS_KEK configured on backend'],
    steps: [
      {
        stepNumber: 1,
        title: 'Request Enrollment Ticket or Pairing Token',
        actor: 'Yantra ERP / Admin',
        fromNodeId: 'app-yantra-erp',
        toNodeId: 'svc-erp-integration',
        action: 'POST /api/v1/integration/stores/enrollment-ticket or /register',
        dataExchanged: 'Workspace identity / store metadata',
        protocol: 'HTTPS REST',
        sourceEvidence: 'Core Backend Platform — Approved technician store & ERP WSS tunnel',
      },
      {
        stepNumber: 2,
        title: 'Machine Enrollment & Credential Encryption',
        actor: 'Yantra ERP',
        fromNodeId: 'erp-backend',
        toNodeId: 'svc-erp-integration',
        action: 'POST /api/v1/integration/stores/enroll -> backend encrypts storeSecret with AES-256-GCM KEK',
        dataExchanged: 'storeId, keyId, storeSecret',
        protocol: 'HTTPS REST',
        stateTransition: 'PENDING_PAIRING -> ACTIVE',
        sourceEvidence: 'Core Backend Platform — Approved technician store & ERP WSS tunnel',
      },
      {
        stepNumber: 3,
        title: 'Establish HMAC-Authenticated WSS Tunnel',
        actor: 'CloudConnectorService',
        fromNodeId: 'erp-cloud-connector',
        toNodeId: 'svc-tunnel-broker',
        action: 'Upgrade /tunnel/v1 with X-Store-Id, X-Key-Id, X-Timestamp, X-Nonce, X-Signature',
        dataExchanged: 'Canonical HMAC-SHA256 signature',
        protocol: 'WSS + HMAC-SHA256',
        stateTransition: 'Offline -> WSS Connected',
        sourceEvidence: 'Core Backend Platform — Approved technician store & ERP WSS tunnel',
      },
    ],
    alternativeBranches: [
      {
        title: 'Expired Timestamp or Replayed Nonce',
        trigger: 'Timestamp skew > 60s or reused nonce within 120s',
        behavior: 'TunnelBroker rejects upgrade with HTTP 401 and destroys socket.',
        recovery: 'CloudConnector regenerates fresh timestamp/nonce and reconnects.',
        verified: true,
        originStepNumber: 3,
      },
    ],
    sequenceMermaid: `sequenceDiagram
  participant ERP as Yantra ERP
  participant Reg as Store Registry
  participant TB as TunnelBroker
  participant DB as MySQL
  ERP->>Reg: POST /api/v1/integration/stores/enroll
  Reg->>DB: Encrypt secret (AES-256-GCM) in store_credentials
  Reg-->>ERP: { storeId, keyId, storeSecret }
  ERP->>TB: WSS Upgrade /tunnel/v1 (HMAC + Timestamp + Nonce)
  TB->>DB: Lookup encrypted secret & verify signature
  TB-->>ERP: 101 Switching Protocols (Connected)`,
    stateMachineMermaid: `stateDiagram-v2
  [*] --> PendingPairing
  PendingPairing --> ActiveOffline: Enrolled / Paired
  ActiveOffline --> Connected: WSS Handshake Valid
  Connected --> ActiveOffline: WS Close -> Drain Queue on Reconnect`,
    status: 'verified_implemented',
    visibility: 'public',
    sourceRefs: [{ repo: 'yantra-care', file: 'verified-public-capability' }],
  },
  {
    id: 'wf-14-erp-product-stock',
    title: '14. ERP Product Creation & Stock Management',
    category: 'erp_store',
    summary: 'Shopkeeper creates spare parts, receives stock via Purchase/GRN, and adjusts inventory atomically in Yantra ERP.',
    actors: ['Shopkeeper UI', 'ERP Backend', 'InventoryService', 'ERP Prisma/MySQL'],
    preconditions: ['Authenticated ERP workspace user'],
    steps: [
      {
        stepNumber: 1,
        title: 'Create or Update Inventory Item',
        actor: 'ERP UI',
        fromNodeId: 'app-yantra-erp',
        toNodeId: 'erp-inventory',
        action: 'POST /api/inventory/items with SKU, HSN, GST %, purchase & selling prices',
        dataExchanged: 'Item master payload',
        protocol: 'Local HTTP REST',
        sourceEvidence: 'Yantra ERP Platform — Verified implementation capability',
      },
      {
        stepNumber: 2,
        title: 'Receive Stock (GRN) or Adjust Stock',
        actor: 'InventoryService',
        fromNodeId: 'erp-inventory',
        toNodeId: 'erp-mysql',
        action: 'POST /api/purchases/grn or /api/inventory/adjust -> atomic stocktransaction & stockmovement',
        dataExchanged: 'Quantity delta, warehouseId',
        protocol: 'Prisma MySQL Transaction',
        sourceEvidence: 'Yantra ERP Platform — Worker scheduling & ERP inventory transactions',
      },
    ],
    alternativeBranches: [
      {
        title: 'Insufficient Stock on Sale / Adjustment',
        trigger: 'Requested deduction exceeds available warehouse stock',
        behavior: 'Transaction rejects mutation with validation error.',
        recovery: 'Shopkeeper records purchase/GRN or adjusts quantity.',
        verified: true,
        originStepNumber: 2,
      },
    ],
    sequenceMermaid: `sequenceDiagram
  participant UI as ERP Electron UI
  participant Inv as InventoryService
  participant DB as ERP MySQL (Prisma)
  UI->>Inv: POST /api/inventory/items
  Inv->>DB: INSERT item
  UI->>Inv: POST /api/purchases/grn
  Inv->>DB: Transaction: update stock + stocktransaction`,
    stateMachineMermaid: `stateDiagram-v2
  [*] --> Created
  Created --> InStock: GRN / Positive Adjustment
  InStock --> LowStock: Sales / Marketplace Consumption
  LowStock --> OutOfStock: Available == 0`,
    status: 'verified_implemented',
    visibility: 'public',
    sourceRefs: [{ repo: 'yantra-erp', file: 'verified-public-capability' }],
  },
  {
    id: 'wf-15-tech-eligibility',
    title: '15. Technician-Sale Product Eligibility Control',
    category: 'erp_store',
    summary: 'Shopkeeper explicitly publishes eligible ERP items in marketplacelisting for approved technicians — isolated from ordinary customers.',
    actors: ['Shopkeeper ERP', 'ERP MarketplaceService', 'Yantra Care Store', 'Technician App'],
    preconditions: ['Item exists in ERP workspace'],
    steps: [
      {
        stepNumber: 1,
        title: 'Publish Item to Technician Marketplace',
        actor: 'Shopkeeper ERP',
        fromNodeId: 'erp-marketplace',
        toNodeId: 'erp-mysql',
        action: 'Upsert marketplacelisting with isPublished = true, marketplacePrice, and taxClassification',
        dataExchanged: 'itemId, isPublished, marketplacePrice',
        protocol: 'Prisma MySQL',
        sourceEvidence: 'Yantra ERP Platform — Approved technician store & ERP WSS tunnel',
      },
      {
        stepNumber: 2,
        title: 'Enforce Eligibility on Catalog Sync & Quote',
        actor: 'MarketplaceOrderService',
        fromNodeId: 'erp-marketplace',
        toNodeId: 'erp-cloud-connector',
        action: 'Only published items sync to store_catalog_item; unpublished items throw during getAuthoritativeQuote()',
        dataExchanged: 'Filtered eligible catalog items',
        protocol: 'WSS JSON-RPC',
        sourceEvidence: 'Yantra ERP Platform — Approved technician store & ERP WSS tunnel',
      },
    ],
    alternativeBranches: [
      {
        title: 'Shopkeeper Unpublishes Product',
        trigger: 'listing.isPublished set to false',
        behavior: 'Quote and reservation fail immediately even if technician cached an old product ID.',
        recovery: 'Catalog sync removes or marks item unavailable.',
        verified: true,
        originStepNumber: 2,
      },
    ],
    sequenceMermaid: `sequenceDiagram
  participant Shop as ERP Shopkeeper
  participant Mkt as MarketplaceOrderService
  participant Sync as CloudConnector
  participant Tech as Technician Store API
  Shop->>Mkt: Set marketplacelisting.isPublished = true
  Mkt-->>Sync: Expose eligible item in catalogProvider
  Sync-->>Tech: Sync into store_catalog_item (technician-only)`,
    stateMachineMermaid: `stateDiagram-v2
  [*] --> InternalOnly
  InternalOnly --> TechnicianPublished: isPublished = true
  TechnicianPublished --> InternalOnly: Shopkeeper Unpublishes`,
    status: 'verified_implemented',
    visibility: 'public',
    sourceRefs: [{ repo: 'yantra-erp', file: 'verified-public-capability' }],
  },
  {
    id: 'wf-16-erp-catalog-sync',
    title: '16. ERP Catalog Synchronization',
    category: 'erp_store',
    summary: 'Durable, lease-locked paginated catalog synchronization from Yantra ERP over WSS into store_catalog_item.',
    actors: ['Admin / Scheduler', 'Persistent Sync Dispatcher', 'TunnelBroker', 'ERP CloudConnector', 'Store DB Pool'],
    preconditions: ['Store registered & WSS connected'],
    steps: [
      {
        stepNumber: 1,
        title: 'Enqueue Lease-Locked Sync Job',
        actor: 'ERP Integration Service',
        fromNodeId: 'svc-erp-integration',
        toNodeId: 'job-store-sync',
        action: 'POST /api/v1/integration/stores/:storeId/sync-catalog inserts store_sync_jobs with active_store_lock',
        dataExchanged: 'jobId, storeId, page_size=100',
        protocol: 'MySQL Store Pool',
        stateTransition: 'QUEUED -> RUNNING',
        branches: [
          {
            condition: 'Sync already active for same storeId',
            outcome: 'error',
            description: 'UNIQUE KEY uq_ssj_active_store rejects duplicate concurrent sync.',
            verified: true,
          },
        ],
        sourceEvidence: 'Core Backend Platform — Approved technician store & ERP WSS tunnel',
      },
      {
        stepNumber: 2,
        title: 'Fetch Paginated Catalog Over WSS Tunnel',
        actor: 'TunnelBroker',
        fromNodeId: 'svc-tunnel-broker',
        toNodeId: 'erp-cloud-connector',
        action: 'Dispatch JSON-RPC catalog pages with cursor until hasMore == false',
        dataExchanged: 'Cursor, items[], totalMatching',
        protocol: 'WSS JSON-RPC 2.0',
        sourceEvidence: 'Yantra ERP Platform — Verified implementation capability',
      },
      {
        stepNumber: 3,
        title: 'Upsert Catalog & Complete Job',
        actor: 'Sync Dispatcher',
        fromNodeId: 'job-store-sync',
        toNodeId: 'db-mysql-store',
        action: 'Upsert store_catalog_item on (store_id, external_item_id) and update store_registry.last_catalog_sync_at',
        dataExchanged: 'Stock counts, prices, timestamps',
        protocol: 'MySQL Store Pool',
        stateTransition: 'RUNNING -> COMPLETED',
        sourceEvidence: 'Core Backend Platform — Approved technician store & ERP WSS tunnel',
      },
    ],
    alternativeBranches: [
      {
        title: 'Tunnel Disconnects Mid-Sync',
        trigger: 'WSS closes before all pages complete',
        behavior: 'Job transitions to RETRYING (up to max_attempts=3) or FAILED.',
        recovery: 'Admin retries via POST /sync-jobs/:jobId/retry once store is online.',
        verified: true,
        originStepNumber: 2,
      },
    ],
    sequenceMermaid: `sequenceDiagram
  participant Svc as ERP Integration
  participant Job as store_sync_jobs
  participant TB as TunnelBroker
  participant ERP as ERP CloudConnector
  participant DB as Store MySQL Pool
  Svc->>Job: Insert QUEUED job (uq_ssj_active_store)
  loop Paginated Cursor
    TB->>ERP: JSON-RPC catalog.fetch(cursor)
    ERP-->>TB: items[], nextCursor
    Svc->>DB: Upsert store_catalog_item
  end
  Svc->>Job: Mark COMPLETED`,
    stateMachineMermaid: `stateDiagram-v2
  [*] --> QUEUED
  QUEUED --> RUNNING: Acquire Lease
  RUNNING --> COMPLETED: All Pages Synced
  RUNNING --> RETRYING: Tunnel Drop (attempts < 3)
  RETRYING --> RUNNING
  RETRYING --> FAILED: Max Attempts Reached`,
    status: 'verified_implemented',
    visibility: 'public',
    sourceRefs: [{ repo: 'yantra-care', file: 'verified-public-capability' }],
  },
  {
    id: 'wf-17-tech-store-browse',
    title: '17. Technician-Only Store Browsing',
    category: 'erp_store',
    summary: 'Approved technicians browse eligible spare parts with real-time stock freshness badges.',
    actors: ['Technician App', 'Auth + Approval Guard', 'Technician Store Controller', 'Store DB'],
    preconditions: ['Technician authenticated & approved in TEMS'],
    steps: [
      {
        stepNumber: 1,
        title: 'Request Eligible Spare Parts',
        actor: 'Technician App',
        fromNodeId: 'mod-tech-store',
        toNodeId: 'svc-store-commerce',
        action: 'GET /api/technicians/store/products (filtered by search, category, brand, storeId)',
        dataExchanged: 'Query filters + technician JWT',
        protocol: 'HTTPS REST',
        sourceEvidence: 'Core Backend Platform — Approved technician store & ERP WSS tunnel',
      },
      {
        stepNumber: 2,
        title: 'Compute Stock Freshness & Return Catalog',
        actor: 'Technician Store Controller',
        fromNodeId: 'svc-store-commerce',
        toNodeId: 'db-mysql-store',
        action: 'Query store_catalog_item joined with store_registry and compute LIVE_CONFIRMED / SYNCED_RECENTLY / STALE_SYNC / CACHED_STORE_OFFLINE',
        dataExchanged: 'Paginated products + stock freshness metadata',
        protocol: 'MySQL Store Pool',
        sourceEvidence: 'Core Backend Platform — Approved technician store & ERP WSS tunnel',
      },
    ],
    alternativeBranches: [
      {
        title: 'Customer Attempts Store Access',
        trigger: 'Customer JWT calls /api/technicians/store/products',
        behavior: 'roleCheck(["technician"]) blocks request with HTTP 403.',
        recovery: 'Technician store remains strictly isolated to approved technicians.',
        verified: true,
        originStepNumber: 1,
      },
    ],
    sequenceMermaid: `sequenceDiagram
  participant T as Technician App
  participant G as roleCheck + Approved Guard
  participant S as Technician Store API
  participant DB as Store MySQL Pool
  T->>G: GET /api/technicians/store/products
  G->>S: Authorized Approved Technician
  S->>DB: Query store_catalog_item + store_registry
  S-->>T: Products + calculateStockFreshness()`,
    stateMachineMermaid: `stateDiagram-v2
  [*] --> FetchingCatalog
  FetchingCatalog --> LiveConfirmed: Store Online & Sync <= 15m
  FetchingCatalog --> StaleOrCached: Store Offline or Sync > 60m`,
    status: 'verified_implemented',
    visibility: 'public',
    sourceRefs: [{ repo: 'yantra-care', file: 'verified-public-capability' }],
  },
  {
    id: 'wf-18-cart-checkout',
    title: '18. Technician Store Cart & Checkout',
    category: 'erp_store',
    summary: 'Technician manages cart & delivery addresses and places a spare parts order with online Razorpay or Pay-on-Delivery.',
    actors: ['Technician App', 'Technician Store API', 'ERP Marketplace', 'MySQL'],
    preconditions: ['Approved technician', 'Valid delivery address'],
    steps: [
      {
        stepNumber: 1,
        title: 'Manage Cart & Delivery Address',
        actor: 'Technician App',
        fromNodeId: 'mod-tech-store',
        toNodeId: 'svc-store-commerce',
        action: 'POST /api/technicians/store/cart & /addresses',
        dataExchanged: 'item_id, quantity, shipping address',
        protocol: 'HTTPS REST',
        sourceEvidence: 'Core Backend Platform — Technician dispatch, KYC & inspection governance',
      },
      {
        stepNumber: 2,
        title: 'Submit Parts Order',
        actor: 'Technician App',
        fromNodeId: 'mod-tech-store',
        toNodeId: 'svc-store-commerce',
        action: 'POST /api/technicians/store/orders -> creates technician_parts_orders & items',
        dataExchanged: 'order_number, total_amount, payment_mode',
        protocol: 'HTTPS REST + MySQL',
        stateTransition: 'Cart -> Order Placed (Pending Stock/Payment)',
        sourceEvidence: 'Core Backend Platform — Approved technician store & ERP WSS tunnel',
      },
    ],
    alternativeBranches: [
      {
        title: 'Insufficient Stock at Checkout',
        trigger: 'Requested quantity exceeds available_stock',
        behavior: 'Order creation / ERP reservation fails with insufficient stock error.',
        recovery: 'Technician reduces quantity or switches store.',
        verified: true,
      },
    ],
    sequenceMermaid: `sequenceDiagram
  participant T as Technician App
  participant S as Technician Store API
  participant DB as MySQL
  T->>S: POST /api/technicians/store/cart
  S->>DB: Upsert technician_cart_items
  T->>S: POST /api/technicians/store/orders
  S->>DB: Insert technician_parts_orders & order_items
  S-->>T: 201 Order Placed`,
    stateMachineMermaid: `stateDiagram-v2
  [*] --> CartActive
  CartActive --> OrderPlaced: Submit Checkout
  OrderPlaced --> PaymentPending: Online Razorpay Selected
  OrderPlaced --> ConfirmedPOD: Pay On Delivery`,
    status: 'verified_implemented',
    visibility: 'public',
    sourceRefs: [{ repo: 'yantra-care', file: 'verified-public-capability' }],
  },
  {
    id: 'wf-19-stock-reservation',
    title: '19. ERP Stock Reservation & Expiry',
    category: 'erp_store',
    summary: 'Reserves stock on Yantra ERP during store order placement and releases expired unpaid holds via yantra-worker.',
    actors: ['Technician Store API', 'TunnelBroker', 'Yantra ERP Marketplace', 'Yantra Worker'],
    preconditions: ['Order created against connected ERP store'],
    steps: [
      {
        stepNumber: 1,
        title: 'Dispatch Stock Reservation RPC',
        actor: 'Store Commerce Engine',
        fromNodeId: 'svc-store-commerce',
        toNodeId: 'svc-tunnel-broker',
        action: 'Call marketplaceReserveHandler over WSS tunnel with idempotencyKey',
        dataExchanged: 'orderNumber, items[], shippingAddress',
        protocol: 'WSS JSON-RPC 2.0',
        sourceEvidence: 'Yantra ERP Platform — Verified implementation capability',
      },
      {
        stepNumber: 2,
        title: 'Atomic ERP Stock Hold',
        actor: 'Yantra ERP Marketplace',
        fromNodeId: 'erp-marketplace',
        toNodeId: 'erp-mysql',
        action: 'Verify isPublished & stock, deduct available stock into reservation',
        dataExchanged: 'marketplaceorder record',
        protocol: 'Prisma Transaction',
        stateTransition: 'Available -> Reserved',
        sourceEvidence: 'Yantra ERP Platform — Approved technician store & ERP WSS tunnel',
      },
      {
        stepNumber: 3,
        title: 'Expire Unpaid Reservations',
        actor: 'Yantra Worker',
        fromNodeId: 'job-reservation-expiry',
        toNodeId: 'db-mysql-primary',
        action: 'initStoreReservationExpiryCron() cancels stale unpaid reservations and releases stock',
        dataExchanged: 'Expired order IDs',
        protocol: 'Cron + MySQL + ERP RPC',
        stateTransition: 'Reserved -> Released (Expired)',
        sourceEvidence: 'Core Backend Platform — Worker scheduling & ERP inventory transactions',
      },
    ],
    alternativeBranches: [
      {
        title: 'ERP Offline During Reservation',
        trigger: 'Store disconnected from TunnelBroker',
        behavior: 'Queued in store_outbound_queue or order rejected if live confirmation required.',
        recovery: 'Drains on WSS reconnect.',
        verified: true,
        originStepNumber: 1,
      },
    ],
    sequenceMermaid: `sequenceDiagram
  participant S as Store API
  participant TB as TunnelBroker
  participant ERP as Yantra ERP
  participant W as yantra-worker
  S->>TB: Reserve RPC (idempotencyKey)
  TB->>ERP: marketplaceReserveHandler
  ERP-->>TB: Reserved
  Note over W: If payment abandoned past TTL
  W->>S: Expire stale reservation & release stock`,
    stateMachineMermaid: `stateDiagram-v2
  [*] --> Reserved
  Reserved --> Committed: Payment Verified
  Reserved --> Released: Worker Reservation Expiry Cron`,
    status: 'verified_implemented',
    visibility: 'public',
    sourceRefs: [{ repo: 'yantra-care', file: 'verified-public-capability' }],
  },
  {
    id: 'wf-20-store-payment',
    title: '20. Store Order Payment Verification',
    category: 'erp_store',
    summary: 'Creates Razorpay order for technician parts order, verifies HMAC signature, and reconciles pending store orders.',
    actors: ['Technician App', 'Technician Store Controller', 'Razorpay', 'MySQL'],
    preconditions: ['technician_parts_orders record created'],
    steps: [
      {
        stepNumber: 1,
        title: 'Create Store Razorpay Order',
        actor: 'Technician App',
        fromNodeId: 'mod-tech-store',
        toNodeId: 'svc-store-commerce',
        action: 'createTechnicianRazorpayOrder using server-stored total_amount',
        dataExchanged: 'orderId, razorpayOrderId',
        protocol: 'HTTPS REST',
        sourceEvidence: 'Core Backend Platform — Approved technician store & ERP WSS tunnel',
      },
      {
        stepNumber: 2,
        title: 'Verify HMAC Signature',
        actor: 'Technician Store Controller',
        fromNodeId: 'svc-store-commerce',
        toNodeId: 'db-mysql-primary',
        action: 'verifyTechnicianRazorpayPayment using safeCompareSignatures and update payment_status=paid',
        dataExchanged: 'payment_gateway_payment_id, payment_status',
        protocol: 'MySQL ACID Transaction',
        stateTransition: 'Pending -> Paid',
        sourceEvidence: 'Core Backend Platform — Approved technician store & ERP WSS tunnel',
      },
    ],
    alternativeBranches: [
      {
        title: 'Store Payment Verification Interrupted',
        trigger: 'App closed before confirm callback',
        behavior: 'reconcilePendingTechnicianOrders reconciles unpaid store orders against Razorpay.',
        recovery: 'Technician triggers reconciliation or retries payment.',
        verified: true,
        originStepNumber: 2,
      },
    ],
    sequenceMermaid: `sequenceDiagram
  participant T as Technician App
  participant S as Store Controller
  participant R as Razorpay
  participant DB as MySQL
  T->>S: Create Razorpay order for parts order
  S->>R: Create order
  T->>S: Verify payment (signature)
  S->>S: safeCompareSignatures()
  S->>DB: Mark payment_status=paid`,
    stateMachineMermaid: `stateDiagram-v2
  [*] --> PaymentPending
  PaymentPending --> Paid: HMAC Verified
  PaymentPending --> Failed: Gateway Declined`,
    status: 'verified_implemented',
    visibility: 'public',
    sourceRefs: [{ repo: 'yantra-care', file: 'verified-public-capability' }],
  },
  {
    id: 'wf-21-store-fulfillment',
    title: '21. Store Order Fulfillment & Invoicing',
    category: 'erp_store',
    summary: 'Shopkeeper packs and dispatches technician parts order in Yantra ERP, syncing tracking details and invoice back to Yantra Care.',
    actors: ['Yantra ERP Shopkeeper', 'CloudConnector', 'TunnelBroker', 'Store API', 'Technician App'],
    preconditions: ['Order paid or confirmed POD'],
    steps: [
      {
        stepNumber: 1,
        title: 'Update Fulfillment Status in ERP',
        actor: 'Shopkeeper ERP',
        fromNodeId: 'erp-marketplace',
        toNodeId: 'erp-cloud-connector',
        action: 'Dispatch order with courier_name, tracking_number, and invoice_number',
        dataExchanged: 'Fulfillment status, tracking metadata',
        protocol: 'WSS JSON-RPC',
        stateTransition: 'Placed -> Packed -> Dispatched -> Delivered',
        sourceEvidence: 'Yantra ERP Platform — Approved technician store & ERP WSS tunnel',
      },
      {
        stepNumber: 2,
        title: 'Sync Fulfillment & Serve Invoice',
        actor: 'Technician App',
        fromNodeId: 'mod-tech-store',
        toNodeId: 'svc-store-commerce',
        action: 'View updated fulfillment status and download getTechnicianOrderInvoice PDF',
        dataExchanged: 'Order details + PDF invoice',
        protocol: 'HTTPS REST',
        sourceEvidence: 'Core Backend Platform — Approved technician store & ERP WSS tunnel',
      },
    ],
    alternativeBranches: [
      {
        title: 'Order Cancelled Before Dispatch',
        trigger: 'Technician or shopkeeper cancels order',
        behavior: 'cancelTechnicianOrder updates status, releases stock, and triggers Razorpay refund if already paid.',
        recovery: 'Refund tracked in refund_status / refund_id.',
        verified: true,
      },
    ],
    sequenceMermaid: `sequenceDiagram
  participant ERP as Yantra ERP
  participant TB as TunnelBroker
  participant DB as MySQL
  participant T as Technician App
  ERP->>TB: marketplaceStatusUpdate (DISPATCHED + tracking)
  TB->>DB: Update technician_parts_orders
  T->>DB: GET order detail & PDF invoice`,
    stateMachineMermaid: `stateDiagram-v2
  [*] --> Placed
  Placed --> Packed
  Packed --> Dispatched
  Dispatched --> Delivered
  Placed --> Cancelled`,
    status: 'verified_implemented',
    visibility: 'public',
    sourceRefs: [{ repo: 'yantra-erp', file: 'verified-public-capability' }],
  },
  {
    id: 'wf-22-notification-delivery',
    title: '22. Multi-Channel Notification Delivery',
    category: 'realtime_notifications',
    summary: 'Dispatches in-app notification records, Firebase FCM push notifications, TextBee/Twilio SMS, and email alerts.',
    actors: ['Domain Service', 'Notification Service', 'MySQL', 'Firebase FCM', 'TextBee / Twilio'],
    preconditions: ['Target user registered with preferences and optional FCM token'],
    steps: [
      {
        stepNumber: 1,
        title: 'Persist In-App Record & Check Preferences',
        actor: 'Notification Service',
        fromNodeId: 'svc-notifications',
        toNodeId: 'db-mysql-primary',
        action: 'Insert notification_records and check customer_notification_preferences & user_fcm_tokens',
        dataExchanged: 'Category, title, body, userId',
        protocol: 'MySQL TCP',
        sourceEvidence: 'Core Backend Platform — Multi-channel push & SMS notifications',
      },
      {
        stepNumber: 2,
        title: 'Dispatch Push & SMS Channels',
        actor: 'Notification Service',
        fromNodeId: 'svc-notifications',
        toNodeId: 'ext-firebase',
        action: 'Send FCM multicast and optional SMS via smsNotificationService',
        dataExchanged: 'FCM payload + masked SMS request',
        protocol: 'HTTPS',
        sourceEvidence: 'Core Backend Platform — Multi-channel push & SMS notifications',
      },
    ],
    alternativeBranches: [
      {
        title: 'External Push / SMS Fails',
        trigger: 'Invalid FCM token or SMS gateway timeout',
        behavior: 'Invalid token pruned; core booking/payment operation is never rolled back.',
        recovery: 'Customer still sees alert in in-app Notifications screen.',
        verified: true,
        originStepNumber: 2,
      },
    ],
    sequenceMermaid: `sequenceDiagram
  participant Svc as Domain Service
  participant N as NotificationService
  participant DB as MySQL
  participant FCM as Firebase FCM
  Svc->>N: notify(userId, category, payload)
  N->>DB: Insert notification_records & fetch user_fcm_tokens
  N->>FCM: Send multicast push`,
    stateMachineMermaid: `stateDiagram-v2
  [*] --> Queued
  Queued --> PersistedInApp
  PersistedInApp --> PushSent: FCM Success
  PersistedInApp --> PushFailed: Stale Token Pruned`,
    status: 'verified_implemented',
    visibility: 'public',
    sourceRefs: [{ repo: 'yantra-care', file: 'verified-public-capability' }],
  },
  {
    id: 'wf-23-offline-sync',
    title: '23. Technician Offline Outbox Synchronization',
    category: 'technician_operations',
    summary: 'Persists field job mutations in Hive while offline and replays them sequentially when connectivity returns.',
    actors: ['Technician App', 'Hive OutboxService', 'Connectivity Listener', 'Yantra API'],
    preconditions: ['Technician device offline or flaky mobile network'],
    steps: [
      {
        stepNumber: 1,
        title: 'Enqueue Mutation in Hive',
        actor: 'OutboxService',
        fromNodeId: 'mod-tech-jobs',
        toNodeId: 'mod-tech-offline',
        action: 'Save OutboxItem (job update / inspection) into Hive syncQueueBox and increment pendingCountNotifier',
        dataExchanged: 'Serialized OutboxItem + local media paths',
        protocol: 'Local Hive Storage',
        stateTransition: 'Pending -> Queued Offline',
        sourceEvidence: 'Technician Flutter App — Offline outbox queue & replay engine',
      },
      {
        stepNumber: 2,
        title: 'Detect Connectivity Restoration',
        actor: 'Connectivity Listener',
        fromNodeId: 'mod-tech-offline',
        toNodeId: 'api-core',
        action: 'Connectivity().onConnectivityChanged triggers syncAll() and replays queued API calls',
        dataExchanged: 'Queued REST requests',
        protocol: 'HTTPS REST',
        stateTransition: 'Queued Offline -> Synced',
        sourceEvidence: 'Technician Flutter App — Offline outbox queue & replay engine',
      },
    ],
    alternativeBranches: [
      {
        title: 'Sync Interrupted Mid-Queue',
        trigger: 'Network drops again while draining Outbox',
        behavior: 'Synced items marked complete; remaining items stay in Hive for next reconnect.',
        recovery: 'Auto-retries on next connectivity event or manual sync.',
        verified: true,
        originStepNumber: 2,
      },
    ],
    sequenceMermaid: `sequenceDiagram
  participant UI as Job / Inspection UI
  participant OB as Hive OutboxService
  participant Net as Connectivity Stream
  participant API as Yantra API
  UI->>OB: Enqueue OutboxItem (offline)
  Net-->>OB: Connectivity restored
  OB->>API: Replay queued mutations
  API-->>OB: 200 OK -> mark synced & clean orphaned media`,
    stateMachineMermaid: `stateDiagram-v2
  [*] --> Queued
  Queued --> Syncing: Connectivity Restored
  Syncing --> Synced: HTTP 2xx
  Syncing --> Queued: Network Interrupted`,
    status: 'verified_implemented',
    visibility: 'public',
    sourceRefs: [{ repo: 'yantra-tech-flutter', file: 'verified-public-capability' }],
  },
  {
    id: 'wf-24-scheduled-jobs',
    title: '24. Dedicated Worker Scheduled Background Jobs',
    category: 'operations_deployment',
    summary: 'yantra-worker executes 4 cron tasks under Redis distributed locks while publishing 10s heartbeats.',
    actors: ['PM2', 'yantra-worker', 'Redis', 'MySQL', 'Backup Storage'],
    preconditions: ['MySQL & authenticated Redis verified ready at boot'],
    steps: [
      {
        stepNumber: 1,
        title: 'Verify DB + Redis & Elect Leader',
        actor: 'workerRuntime.js',
        fromNodeId: 'worker-core',
        toNodeId: 'infra-redis',
        action: 'Ping MySQL primary + store pools, waitForRedisReady(), initAllCrons({ forceLeader: true })',
        dataExchanged: 'yc:worker:status (45s TTL)',
        protocol: 'Redis RESP',
        stateTransition: 'Starting -> Ready',
        sourceEvidence: 'Core Backend Platform — Worker scheduling & ERP inventory transactions',
      },
      {
        stepNumber: 2,
        title: 'Execute 4 Scheduled Crons',
        actor: 'cronJobs.js',
        fromNodeId: 'worker-core',
        toNodeId: 'db-mysql-primary',
        action: 'Run SEO pinger, DB backup cron, warranty/AMC reminder cron, and store reservation expiry cron',
        dataExchanged: 'Backups, notifications, expired orders',
        protocol: 'node-cron + jobRunner lock',
        sourceEvidence: 'Core Backend Platform — Worker scheduling & ERP inventory transactions',
      },
    ],
    alternativeBranches: [
      {
        title: 'Redis Unavailable at Worker Boot',
        trigger: 'waitForRedisReady() fails',
        behavior: 'Worker aborts startup cleanly so distributed cron locks cannot be bypassed.',
        recovery: 'Fix Redis auth/connectivity; PM2 restarts worker.',
        verified: true,
        originStepNumber: 1,
      },
    ],
    sequenceMermaid: `sequenceDiagram
  participant W as yantra-worker
  participant DB as MySQL
  participant R as Redis
  W->>DB: pingDatabase + storePool
  W->>R: waitForRedisReady()
  W->>R: SET yc:worker:status (every 10s, EX 45)
  loop Cron Schedules
    W->>R: Acquire distributed job lock
    W->>DB: Execute Backup / Reminders / StoreExpiry
  end`,
    stateMachineMermaid: `stateDiagram-v2
  [*] --> Starting
  Starting --> Ready: DB + Redis Verified
  Starting --> Failed: Redis Unavailable
  Ready --> Draining: SIGTERM / SIGINT
  Draining --> Stopped`,
    status: 'verified_implemented',
    visibility: 'public',
    sourceRefs: [{ repo: 'yantra-care', file: 'verified-public-capability' }],
  },
  {
    id: 'wf-25-automated-deployment',
    title: '25. Automated Production Deployment Pipeline',
    category: 'operations_deployment',
    summary: 'Flock-locked Ubuntu deployment script verifying resources, creating pre-deploy MySQL backup, migrating, cutting over PM2, and probing health.',
    actors: ['GitHub', 'deploy.sh', 'MySQL', 'Redis', 'PM2', 'Backup HDD'],
    preconditions: ['Clean git tree', 'HDD backup mount mounted', 'Production .env present'],
    steps: [
      {
        stepNumber: 1,
        title: 'Preflight & Resource Verification',
        actor: 'deploy.sh',
        fromNodeId: 'infra-deploy',
        toNodeId: 'infra-backup-storage',
        action: 'Acquire deploy.lock, check Node >= 20, RAM, SSD, and HDD backup mountpoint',
        dataExchanged: 'System resource telemetry',
        protocol: 'Bash / Linux procfs',
        sourceEvidence: 'Deployment & Operations Automation — Automated pre-deploy backup, cutover & rollback checks',
      },
      {
        stepNumber: 2,
        title: 'Pre-Deploy Backup & SHA-256 Check',
        actor: 'deploy.sh',
        fromNodeId: 'infra-deploy',
        toNodeId: 'db-mysql-primary',
        action: 'Ping MySQL & Redis, run mysqldump | gzip, verify gzip -t, write checksum',
        dataExchanged: 'pre_deploy_<ts>_<sha>.sql.gz',
        protocol: 'mysqldump + gzip',
        sourceEvidence: 'Deployment & Operations Automation — Automated pre-deploy backup, cutover & rollback checks',
      },
      {
        stepNumber: 3,
        title: 'Install Deps, Migrate & Cutover PM2',
        actor: 'deploy.sh',
        fromNodeId: 'infra-deploy',
        toNodeId: 'infra-pm2',
        action: 'Run npm ci, execute migrations, restart yantra-api & yantra-worker, verify /health/ready & yc:worker:status',
        dataExchanged: 'current_release.txt commit SHA',
        protocol: 'PM2 + HTTP probe',
        stateTransition: 'Deploying -> Live Verified',
        sourceEvidence: 'Deployment & Operations Automation — Automated pre-deploy backup, cutover & rollback checks',
      },
    ],
    alternativeBranches: [
      {
        title: 'Backup Mountpoint Unmounted',
        trigger: 'mountpoint -q fails',
        behavior: 'Deployment refuses to write backups to OS SSD and exits immediately.',
        recovery: 'Mount backup volume and re-run deploy.sh.',
        verified: true,
        originStepNumber: 1,
      },
    ],
    sequenceMermaid: `sequenceDiagram
  participant D as deploy.sh
  participant DB as MySQL
  participant HDD as Backup Volume
  participant PM2 as PM2 (API + Worker)
  D->>D: flock deploy.lock + RAM/Disk checks
  D->>DB: mysqldump --single-transaction
  D->>HDD: Write gzip + SHA-256 checksum
  D->>DB: Run migrations
  D->>PM2: Restart yantra-api + yantra-worker
  D->>PM2: Verify /health/ready + Redis heartbeat`,
    stateMachineMermaid: `stateDiagram-v2
  [*] --> Preflight
  Preflight --> BackupVerified: DB + Redis + HDD OK
  BackupVerified --> Migrated: npm ci + migrations
  Migrated --> Live: /health/ready + Worker Heartbeat OK`,
    status: 'verified_implemented',
    visibility: 'public',
    sourceRefs: [{ repo: 'yantra-care', file: 'verified-public-capability' }],
  },
  {
    id: 'wf-26-deploy-recovery',
    title: '26. Deployment Failure & Automatic Rollback / Fallback',
    category: 'operations_deployment',
    summary: 'Handles cutover failures with automatic rollback.sh recovery or single-leader API cron fallback.',
    actors: ['deploy.sh', 'rollback.sh', 'PM2', 'Redis', 'yantra-api'],
    preconditions: ['Deployment failed during migrations_applied or pm2_cutover'],
    steps: [
      {
        stepNumber: 1,
        title: 'Trap Exit & Evaluate Rollback Safety',
        actor: 'on_deploy_exit',
        fromNodeId: 'infra-deploy',
        toNodeId: 'infra-pm2',
        action: 'Check ROLLBACK_SAFE flag and PREV_DEPLOYED_COMMIT',
        dataExchanged: 'Stage, exit code, previous commit SHA',
        protocol: 'Bash EXIT Trap',
        sourceEvidence: 'Deployment & Operations Automation — Automated pre-deploy backup, cutover & rollback checks',
      },
      {
        stepNumber: 2,
        title: 'Invoke Automatic Rollback or Cron Fallback',
        actor: 'rollback.sh',
        fromNodeId: 'infra-deploy',
        toNodeId: 'api-core',
        action: 'If previous commit exists & ROLLBACK_SAFE=true -> run rollback.sh; if first deploy worker failed -> stop worker & restart API with DISABLE_CRONS=false',
        dataExchanged: 'Previous release checkout & single-leader fallback',
        protocol: 'Git + PM2',
        stateTransition: 'Failed Cutover -> Rolled Back / Degraded Safe',
        sourceEvidence: 'Deployment & Operations Automation — Automated pre-deploy backup, cutover & rollback checks',
      },
    ],
    alternativeBranches: [
      {
        title: 'Incompatible Schema Change',
        trigger: 'ROLLBACK_SAFE != true',
        behavior: 'Refuses automatic code rollback to prevent schema-code mismatch; preserves pre-deploy backup for manual restore.',
        recovery: 'Operator inspects deploy log and restores backup under maintenance.',
        verified: true,
        originStepNumber: 1,
      },
    ],
    sequenceMermaid: `sequenceDiagram
  participant D as deploy.sh (EXIT trap)
  participant RB as rollback.sh
  participant PM2 as PM2
  D->>D: Detect failure at pm2_cutover
  alt Previous release & ROLLBACK_SAFE=true
    D->>RB: rollback.sh --auto <PREV_COMMIT>
    RB->>PM2: Restore previous release & verify /health/ready
  else First deploy worker failure (API healthy)
    D->>PM2: Stop yantra-worker
    D->>PM2: Restart yantra-api (DISABLE_CRONS=false)
  end`,
    stateMachineMermaid: `stateDiagram-v2
  [*] --> CutoverFailed
  CutoverFailed --> AutoRolledBack: ROLLBACK_SAFE & Prev Release
  CutoverFailed --> ApiCronFallback: First Deploy Worker Failed
  CutoverFailed --> ManualIntervention: Incompatible Schema`,
    status: 'verified_implemented',
    visibility: 'public',
    sourceRefs: [{ repo: 'yantra-care', file: 'verified-public-capability' }],
  },
];
