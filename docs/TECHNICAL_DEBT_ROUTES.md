# API route inventory

This snapshot is the Phase 04 extraction baseline. Each line records method, registration path and route-local middleware in application registration order. The route manifest test detects changes to the registered path or route-local middleware. The composition root still owns app-wide middleware and domain registration order.

```text
GET	/api/health	—
GET	/api/ready	—
GET	/api/private-media/:scope/:fileName	privateMediaRateLimit
POST	/api/customer/account/register	customerAccountIpRateLimit → customerAccountEmailRateLimit
POST	/api/customer/account/login	customerLoginIpRateLimit → customerLoginEmailRateLimit
POST	/api/customer/account/verify-email	customerAccountIpRateLimit
POST	/api/customer/account/resend-verification	customerAccountIpRateLimit → customerAccountEmailRateLimit
POST	/api/customer/account/forgot-password	passwordRecoveryIpRateLimit → customerAccountEmailRateLimit
POST	/api/customer/account/reset-password	passwordRecoveryIpRateLimit
POST	/api/customer/account/logout	—
GET	/api/customer/account/me	requireCustomerAuth
GET	/api/customer/account/profile	requireCustomerAuth
PATCH	/api/customer/account/profile	requireCustomerAuth
POST	/api/customer/account/sessions/revoke	requireCustomerAuth
POST	/api/customer/account/disable	requireCustomerAuth
GET	/api/customer/tickets	requireCustomerAuth
GET	/api/customer/orders	requireCustomerAuth
GET	/api/customer/orders/:id	requireCustomerAuth
GET	/api/customer/orders/:id/payment-qr	requireVerifiedCustomer
POST	/api/customer/orders/:id/payment-proof	requireVerifiedCustomer → express.raw({ type: "application/octet-stream", limit: "4mb" })
GET	/api/customer/notification-preferences	requireCustomerAuth
PATCH	/api/customer/notification-preferences	requireCustomerAuth
GET	/api/customer/account/export	requireCustomerAuth
POST	/api/customer/claims	requireVerifiedCustomer
POST	/api/customer-claims/registrations/:id/unlink	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ queryKey: "event_id", allowDefault: true, allowCheckinAccess: false })
POST	/api/customer-claims/orders/:id/unlink	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ queryKey: "event_id", allowDefault: true, allowCheckinAccess: false })
POST	/api/auth/staff-email/request	requireAuth → staffEmailRateLimit
POST	/api/auth/staff-email/confirm	staffEmailRateLimit
POST	/api/auth/login	loginIpRateLimit → async (req: AuthenticatedRequest, res, next) => { try { const body = readObjectBody(req); const issues: ValidationIssue[] = []; const identifier = normalizeUsername(readRequiredString(body, "username", issues, { label: "Email or username", maxLength: 254 })); const password = readRequiredString(body, "password", issues, { label: "Password", maxLength: 512 }); if (issues.length) return respondValidationError(res, issues); const byEmail = isValidCustomerEmail(identifier) ? await appDb.getUserByStaffEmail(identifier) : undefined; const user = byEmail ?? await appDb.getUserByUsername(identifier); req.staffLogin = { password, user }; return next(); } catch (error) { console.error("Staff login lookup failed:", error); return res.status(500).json({ error: "Failed to login" }); } } → loginUsernameRateLimit
POST	/api/auth/logout	—
GET	/api/auth/me	—
PATCH	/api/auth/profile	requireAuth
GET	/api/auth/preferences	requireAuth
POST	/api/auth/preferences	requireAuth
GET	/api/auth/users	requireRoles(["owner", "admin"])
POST	/api/auth/users	requireRoles(["owner", "admin"]) → staffEmailRateLimit
POST	/api/auth/users/:id/resend-invite	requireRoles(["owner", "admin"]) → staffEmailRateLimit
POST	/api/auth/users/:id/role	requireRoles(["owner", "admin"])
POST	/api/auth/users/:id/permissions	requireRoles(["owner"])
POST	/api/auth/users/:id/status	requireRoles(["owner", "admin"])
POST	/api/auth/users/:id/events	requireRoles(["owner", "admin"])
DELETE	/api/auth/users/:id	requireRoles(["owner", "admin"])
GET	/api/audit-logs	requireRoles(["owner", "admin"]) → auditLogsReadRateLimit
GET	/api/checkin-sessions	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ queryKey: "event_id", allowDefault: true, allowCheckinAccess: false })
POST	/api/checkin-sessions	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ bodyKey: "event_id", allowDefault: true, allowCheckinAccess: false })
POST	/api/checkin-sessions/:id/revoke	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ bodyKey: "event_id", allowDefault: false, allowCheckinAccess: false })
POST	/api/checkin-access/exchange	checkinAccessIpRateLimit → checkinAccessExchangeRateLimit
GET	/api/checkin-access/session	checkinAccessIpRateLimit → checkinAccessSessionReadRateLimit
POST	/api/checkin-access/checkin	checkinAccessIpRateLimit → checkinAccessCheckinRateLimit → requireEventScope({ allowDefault: false, allowCheckinAccess: true, queryKey: null, bodyKey: null, paramKey: null, })
POST	/api/checkin-access/checkin-direct	checkinAccessIpRateLimit → checkinAccessCheckinRateLimit → requireEventScope({ allowDefault: false, allowCheckinAccess: true, queryKey: null, bodyKey: null, paramKey: null })
GET	/api/events	requireAuth
PUT	/api/events/:id/translations	requireRoles(["owner","admin"]) → requireEventScope({paramKey:"id",allowDefault:false,allowCheckinAccess:false,queryKey:null})
POST	/api/events/:id/translate-content	requireRoles(["owner","admin"]) → requireEventScope({paramKey:"id",allowDefault:false,allowCheckinAccess:false,queryKey:null})
POST	/api/events/bulk-archive	requireRoles(["owner"])
POST	/api/events	requireRoles(["owner", "admin"])
POST	/api/events/:id/enable-web-registration	requireRoles(["owner", "admin"]) → requireEventScope({ paramKey: "id", allowDefault: false, allowCheckinAccess: false, queryKey: null, bodyKey: null })
POST	/api/events/:id/clone	requireRoles(["owner", "admin"]) → requireEventScope({ paramKey: "id", allowDefault: true, allowCheckinAccess: false, queryKey: null })
DELETE	/api/events/:id	requireRoles(["owner", "admin"]) → requireEventScope({ paramKey: "id", allowDefault: false, allowCheckinAccess: false, queryKey: null })
POST	/api/events/:id	requireRoles(["owner", "admin"]) → requireEventScope({ paramKey: "id", allowDefault: false, allowCheckinAccess: false, queryKey: null })
GET	/api/facebook-pages	requireRoles(["owner", "admin"])
GET	/api/facebook-pages/:pageId/routing	requireRoles(["owner", "admin"])
GET	/api/channels	requireRoles(["owner", "admin"])
GET	/api/channels/:id/access-token	requireRoles(["owner", "admin"])
GET	/api/channel-platforms	requireAuth
POST	/api/facebook-pages	requireRoles(["owner", "admin"]) → requireEventScope({ bodyKey: "event_id", allowDefault: false, allowCheckinAccess: false, queryKey: null })
POST	/api/channels	requireRoles(["owner", "admin"])
POST	/api/channels/:id/assign	requireRoles(["owner", "admin"])
POST	/api/channels/:id/unassign	requireRoles(["owner", "admin"])
GET	/api/public/events	—
GET	/api/public/events/:slug	—
GET	/api/public/events/:slug/direct-ticketing	—
GET	/api/public/events/:slug/checkout	—
POST	/api/public/events/:slug/orders	webChatRateLimit → requireVerifiedCustomer
POST	/api/public/events/:slug/direct-orders	webChatRateLimit
GET	/api/public/direct-orders/:id	—
GET	/api/public/direct-orders/:id/payment-qr	—
POST	/api/public/direct-orders/:id/payment-proof	webChatRateLimit → express.raw({ type: "application/octet-stream", limit: "4mb" })
POST	/api/webhook/direct-payments	—
GET	carpoolPath	requireRoles(LOGISTICS_ROLES) → logisticsScope
PUT	carpoolPath	requireRoles(LOGISTICS_ROLES) → logisticsScope
GET	roomingPath	requireRoles(LOGISTICS_ROLES) → logisticsScope
PUT	roomingPath	requireRoles(LOGISTICS_ROLES) → logisticsScope
GET	`${kind === "rooms" ? roomingPath : carpoolPath}/report`	requireRoles(LOGISTICS_ROLES) → logisticsScope → registrationsExportRateLimit
GET	/api/events/:eventId/paid-registration/coupons	requireRoles(["owner","admin"]) → paidSettingsScope
PUT	/api/events/:eventId/paid-registration/coupons	requireRoles(["owner","admin"]) → paidSettingsScope
DELETE	/api/events/:eventId/paid-registration/coupons/:code	requireRoles(["owner","admin"]) → paidSettingsScope
POST	/api/public/events/:slug/paid-registration/coupon-preview	publicRegistrationRateLimit → requireVerifiedCustomer
GET	paidSettingsPath	requireRoles(["owner", "admin"]) → paidSettingsScope
GET	/api/events/:eventId/paid-registration/readiness	requireRoles(["owner", "admin"]) → paidSettingsScope
GET	/api/events/:eventId/paid-registration/payment-display	requireRoles(["owner", "admin"]) → paidSettingsScope
PUT	/api/events/:eventId/paid-registration/payment-display	requireRoles(["owner", "admin"]) → paidSettingsScope
POST	/api/events/:eventId/paid-registration/payment-display/qr	requireRoles(["owner","admin"]) → paidSettingsScope → express.raw({type:"application/octet-stream",limit:"4mb",inflate:false})
DELETE	/api/events/:eventId/paid-registration/payment-display/qr	requireRoles(["owner","admin"]) → paidSettingsScope
GET	/api/customer/paid-bookings/:eventId/:id/payment-display	requireVerifiedCustomer
PATCH	paidSettingsPath	requireRoles(["owner", "admin"]) → paidSettingsScope
GET	/api/public/events/:slug/paid-registration	publicRegistrationRateLimit
POST	/api/public/events/:slug/paid-bookings	publicRegistrationRateLimit → requireVerifiedCustomer
POST	/api/customer/paid-bookings/:eventId/messenger-link	publicRegistrationRateLimit → requireVerifiedCustomer
DELETE	/api/customer/paid-bookings/:eventId/messenger-link	requireVerifiedCustomer
GET	/api/customer/paid-bookings	requireVerifiedCustomer
GET	/api/customer/paid-bookings/:eventId/credit	requireVerifiedCustomer
POST	/api/customer/paid-bookings/:eventId/:id/cancel	publicRegistrationRateLimit → requireVerifiedCustomer
POST	/api/customer/paid-bookings/:eventId/:id/reinstate	publicRegistrationRateLimit → requireVerifiedCustomer
GET	/api/customer/paid-bookings/:eventId/:id/attendees/:attendeeId/credential	requireVerifiedCustomer
POST	/api/events/:eventId/paid-registration/checkin	requireRoles(["owner", "admin", "operator", "cashier", "checker"]) → paidSettingsScope
POST	/api/checkin-access/checkin-paid	checkinAccessIpRateLimit → checkinAccessCheckinRateLimit → requireEventScope({ allowDefault: false, allowCheckinAccess: true, queryKey: null, bodyKey: null, paramKey: null })
GET	/api/customer/paid-bookings/:eventId/:id/payment-qr	requireVerifiedCustomer
GET	/api/events/:eventId/paid-registration/attendees	requireRoles(REGISTRATION_ROSTER_ROLES) → paidSettingsScope
GET	/api/events/:eventId/admin-notifications/state	requireRoles(PAID_NOTIFICATION_ROLES) → paidSettingsScope
POST	/api/events/:eventId/admin-notifications/state	requireRoles(PAID_NOTIFICATION_ROLES) → paidSettingsScope
GET	/api/events/:eventId/paid-registration/summary	requireRoles(PAID_NOTIFICATION_ROLES) → paidSettingsScope
GET	/api/events/:eventId/paid-registration/transfer-date-review	requireRoles(["owner","admin"]) → paidSettingsScope
GET	/api/events/:eventId/paid-registration/daily-transfer-report	requireRoles(["owner", "admin"]) → paidSettingsScope
GET	/api/events/:eventId/paid-registration/review-queue	requireRoles(["owner", "admin"]) → paidSettingsScope
GET	/api/events/:eventId/paid-registration/bookings/by-reference/:reference	requireRoles(["owner", "admin"]) → paidSettingsScope
POST	/api/events/:eventId/paid-registration/bookings/by-reference/:reference/contact-email	requireRoles(["owner", "admin"]) → paidSettingsScope → manualOutboundActionRateLimit
POST	/api/events/:eventId/paid-registration/bookings/:id/manage	requireRoles(["owner", "admin"]) → paidSettingsScope
POST	/api/events/:eventId/paid-registration/bookings/:id/review	requireRoles(["owner", "admin"]) → paidSettingsScope
POST	/api/events/:eventId/paid-registration/bookings/:id/proof-analysis	requireRoles(["owner", "admin"]) → paidSettingsScope → paidSlipAnalysisRateLimit → paidProofBody
POST	/api/events/:eventId/paid-registration/bookings/:id/proofs/:attemptId/analysis	requireRoles(["owner","admin"]) → paidSettingsScope → paidStoredSlipAnalysisRateLimit
POST	/api/events/:eventId/paid-registration/bookings/:id/proofs/:attemptId/auto-analysis	requireRoles(["owner", "admin"]) → paidSettingsScope → paidStoredSlipAnalysisRateLimit
POST	/api/customer/paid-bookings/:eventId/:id/proofs	requireVerifiedCustomer → paidProofUploadRateLimit → paidProofBody
POST	/api/events/:eventId/paid-registration/bookings/:id/proofs	requireRoles(["owner", "admin"]) → paidSettingsScope → paidProofUploadRateLimit → paidProofBody
GET	/api/events/:eventId/paid-registration/bookings/:id/proofs/:attemptId	requireRoles(["owner", "admin"]) → paidSettingsScope
PATCH	/api/customer/paid-bookings/:eventId/:id/preferences	requireVerifiedCustomer
GET	/api/customer/paid-bookings/:eventId/:id	requireVerifiedCustomer
POST	/api/public/events/:slug/register	publicRegistrationRateLimit
POST	/api/public/events/:slug/find-ticket	publicTicketRecoveryRateLimit
GET	/api/public/events/:slug/chat/session	publicChatSessionRateLimit
GET	/api/public/events/:slug/chat/history	publicChatHistoryRateLimit
POST	/api/public/events/:slug/chat/attachments/image	webChatRateLimit → express.raw({ type: ["image/png", "image/jpeg", "image/webp"], limit: INBOUND_CHANNEL_IMAGE_MAX_BYTES })
POST	/api/public/events/:slug/chat	webChatRateLimit
GET	/api/registrations/chats	requireRoles(["owner", "admin", "operator", "checker"]) → requireEventScope({ queryKey: "event_id", allowDefault: true, allowCheckinAccess: false })
POST	/api/registrations/chats/resend-tickets	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ bodyKey: "event_id", allowDefault: true, allowCheckinAccess: false }) → manualOutboundActionRateLimit
GET	/api/registrations	requireRoles(REGISTRATION_ROSTER_ROLES) → requireEventScope({ queryKey: "event_id", allowDefault: true, allowCheckinAccess: false })
GET	/api/reports/summary	requireRoles(["owner", "admin", "operator", "viewer"]) → requireEventScope({ queryKey: "event_id", allowDefault: true, allowCheckinAccess: false })
POST	/api/registrations	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ bodyKey: "event_id", allowDefault: true, allowCheckinAccess: false })
POST	/api/registrations/checkin	requireRoles(["owner", "admin", "operator", "cashier", "checker"]) → requireEventScope({ bodyKey: "event_id", allowDefault: false, allowCheckinAccess: false })
POST	/api/registrations/cancel	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ bodyKey: "event_id", allowDefault: false, allowCheckinAccess: false })
POST	/api/registrations/status	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ bodyKey: "event_id", allowDefault: false, allowCheckinAccess: false })
POST	/api/registrations/sms-consent	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ bodyKey: "event_id", allowDefault: true, allowCheckinAccess: false })
POST	/api/registrations/delete	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ bodyKey: "event_id", allowDefault: false, allowCheckinAccess: false })
POST	/api/direct-ticketing/seat-map/analyze	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ queryKey: "event_id", allowDefault: true, allowCheckinAccess: false }) → express.raw({ type: ["image/png", "image/jpeg", "image/webp"], limit: PUBLIC_EVENT_MEDIA_MAX_BYTES })
GET	/api/outreach/campaigns	requireRoles(["owner", "admin", "operator", "viewer"]) → requireEventScope({ queryKey: "event_id", allowDefault: true, allowCheckinAccess: false })
POST	/api/outreach/campaigns	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ bodyKey: "event_id", allowDefault: true, allowCheckinAccess: false })
PATCH	/api/outreach/campaigns/:id	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ bodyKey: "event_id", allowDefault: true, allowCheckinAccess: false })
GET	/api/outreach/campaigns/:id	requireRoles(["owner", "admin", "operator", "viewer"]) → requireEventScope({ queryKey: "event_id", allowDefault: true, allowCheckinAccess: false })
GET	/api/outreach/targets	requireRoles(["owner", "admin", "operator", "viewer"]) → requireEventScope({ queryKey: "event_id", allowDefault: true, allowCheckinAccess: false })
POST	/api/outreach/campaigns/:id/resolve-links	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ bodyKey: "event_id", allowDefault: true, allowCheckinAccess: false })
POST	/api/outreach/targets	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ bodyKey: "event_id", allowDefault: true, allowCheckinAccess: false })
GET	/api/outreach/targets/:id	requireRoles(["owner", "admin", "operator", "viewer"]) → requireEventScope({ queryKey: "event_id", allowDefault: true, allowCheckinAccess: false })
PATCH	/api/outreach/targets/:id	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ bodyKey: "event_id", allowDefault: true, allowCheckinAccess: false })
DELETE	/api/outreach/targets/:id	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ bodyKey: "event_id", allowDefault: true, allowCheckinAccess: false })
POST	/api/outreach/targets/:id/identity	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ bodyKey: "event_id", allowDefault: true, allowCheckinAccess: false })
GET	/api/outreach/targets/:id/drafts	requireRoles(["owner", "admin", "operator", "viewer"]) → requireEventScope({ queryKey: "event_id", allowDefault: true, allowCheckinAccess: false })
POST	/api/outreach/targets/:id/drafts	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ bodyKey: "event_id", allowDefault: true, allowCheckinAccess: false })
POST	/api/outreach/drafts/:id/approve	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ bodyKey: "event_id", allowDefault: true, allowCheckinAccess: false })
GET	/api/outreach/targets/:id/eligibility	requireRoles(["owner", "admin", "operator", "viewer"]) → requireEventScope({ queryKey: "event_id", allowDefault: true, allowCheckinAccess: false })
POST	/api/outreach/drafts/:id/send	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ bodyKey: "event_id", allowDefault: true, allowCheckinAccess: false }) → manualOutboundActionRateLimit
POST	/api/outreach/targets/:id/press-kit/send	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ bodyKey: "event_id", allowDefault: true, allowCheckinAccess: false }) → manualOutboundActionRateLimit
GET	/api/outreach/assets	requireRoles(["owner", "admin", "operator", "viewer"]) → requireEventScope({ queryKey: "event_id", allowDefault: true, allowCheckinAccess: false })
POST	/api/outreach/assets	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ bodyKey: "event_id", allowDefault: true, allowCheckinAccess: false })
GET	/api/outreach/dashboard	requireRoles(["owner", "admin", "operator", "viewer"]) → requireEventScope({ queryKey: "event_id", allowDefault: true, allowCheckinAccess: false })
GET	/api/outreach/reminders	requireRoles(["owner", "admin", "operator", "viewer"]) → requireEventScope({ queryKey: "event_id", allowDefault: true, allowCheckinAccess: false })
GET	/api/outreach/assignees	requireRoles(["owner", "admin", "operator", "viewer"]) → requireEventScope({ queryKey: "event_id", allowDefault: true, allowCheckinAccess: false })
GET	/api/outreach/channel-readiness	requireRoles(["owner", "admin", "operator", "viewer"]) → requireEventScope({ queryKey: "event_id", allowDefault: true, allowCheckinAccess: false })
GET	/api/outreach/targets/export	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ queryKey: "event_id", allowDefault: true, allowCheckinAccess: false })
POST	/api/outreach/targets/import/preview	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ bodyKey: "event_id", allowDefault: true, allowCheckinAccess: false })
POST	/api/outreach/targets/import	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ bodyKey: "event_id", allowDefault: true, allowCheckinAccess: false })
GET	/api/direct-ticketing/performances	requireRoles(["owner", "admin", "operator", "cashier"]) → requireEventScope({ queryKey: "event_id", allowDefault: true, allowCheckinAccess: false })
POST	/api/direct-ticketing/performances	requireRoles(["owner", "admin"]) → requireEventScope({ bodyKey: "event_id", allowDefault: true, allowCheckinAccess: false })
DELETE	/api/direct-ticketing/performances/:id	requireRoles(["owner", "admin"]) → requireEventScope({ bodyKey: "event_id", allowDefault: false, allowCheckinAccess: false })
POST	/api/direct-ticketing/performances/:id/reset	requireRoles(["owner", "admin"]) → requireEventScope({ bodyKey: "event_id", allowDefault: false, allowCheckinAccess: false })
GET	/api/direct-ticketing/seats	requireRoles(["owner", "admin", "operator", "cashier"]) → requireEventScope({ queryKey: "event_id", allowDefault: true, allowCheckinAccess: false })
POST	/api/direct-ticketing/seats/import	requireRoles(["owner", "admin"]) → requireEventScope({ bodyKey: "event_id", allowDefault: true, allowCheckinAccess: false })
GET	/api/direct-ticketing/tickets	requireRoles(["owner", "admin", "operator", "cashier"]) → requireEventScope({ queryKey: "event_id", allowDefault: true, allowCheckinAccess: false })
GET	/api/direct-ticketing/recipients	requireRoles(["owner", "admin", "operator", "cashier"]) → requireEventScope({ queryKey: "event_id", allowDefault: true, allowCheckinAccess: false })
POST	/api/direct-ticketing/recipients	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ bodyKey: "event_id", allowDefault: true, allowCheckinAccess: false })
POST	/api/direct-ticketing/tickets/delivery/batch	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ bodyKey: "event_id", allowDefault: false, allowCheckinAccess: false })
GET	/api/direct-ticketing/orders	requireRoles(["owner", "admin", "operator", "cashier"]) → requireEventScope({ queryKey: "event_id", allowDefault: true, allowCheckinAccess: false })
POST	/api/direct-ticketing/orders/:id/payment	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ bodyKey: "event_id", allowDefault: false, allowCheckinAccess: false })
GET	/api/direct-ticketing/payment-qr	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ queryKey: "event_id", allowDefault: false, allowCheckinAccess: false })
POST	/api/direct-ticketing/tickets	requireRoles(["owner", "admin", "operator", "cashier"]) → requireEventScope({ bodyKey: "event_id", allowDefault: true, allowCheckinAccess: false })
POST	/api/direct-ticketing/tickets/:id/payment	requireRoles(["owner", "admin", "operator", "cashier"]) → requireEventScope({ bodyKey: "event_id", allowDefault: false, allowCheckinAccess: false })
GET	/api/direct-ticketing/tickets/:id/payment-proof	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ queryKey: "event_id", allowDefault: false, allowCheckinAccess: false })
POST	/api/direct-ticketing/tickets/:id/void	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ bodyKey: "event_id", allowDefault: false, allowCheckinAccess: false })
POST	/api/direct-ticketing/tickets/:id/reissue	requireRoles(["owner", "admin", "operator", "cashier"]) → requireEventScope({ bodyKey: "event_id", allowDefault: false, allowCheckinAccess: false })
POST	/api/direct-ticketing/tickets/:id/checkin	requireRoles(["owner", "admin", "operator", "cashier", "checker"]) → requireEventScope({ bodyKey: "event_id", allowDefault: false, allowCheckinAccess: false })
GET	/api/direct-ticketing/tickets/export	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ queryKey: "event_id", allowDefault: false, allowCheckinAccess: false })
GET	/api/direct-ticketing/tickets/export-assets.zip	requireRoles(["owner", "admin", "operator", "cashier"]) → requireEventScope({ queryKey: "event_id", allowDefault: false, allowCheckinAccess: false })
GET	/api/direct-ticketing/inventory/export	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ queryKey: "event_id", allowDefault: false, allowCheckinAccess: false })
GET	/api/direct-ticketing/tickets/print-a4.pdf	requireRoles(["owner", "admin", "operator", "cashier"]) → requireEventScope({ queryKey: "event_id", allowDefault: false, allowCheckinAccess: false })
GET	/api/direct-ticketing/tickets/:id.email.pdf	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ queryKey: "event_id", allowDefault: false, allowCheckinAccess: false })
GET	`/api/direct-ticketing/tickets/:id.${format}`	requireRoles(["owner", "admin", "operator", "cashier"]) → requireEventScope({ queryKey: "event_id", allowDefault: false, allowCheckinAccess: false })
GET	/api/registrations/report	requireRoles(REGISTRATION_ROSTER_ROLES) → requireEventScope({ allowDefault: false, allowCheckinAccess: false }) → registrationsExportRateLimit
GET	/api/registrations/export	requireRoles(REGISTRATION_ROSTER_ROLES) → requireEventScope({ queryKey: "event_id", allowDefault: true, allowCheckinAccess: false }) → registrationsExportRateLimit
GET	`/api/registration-tickets/:id.${format}`	publicTicketRenderRateLimit
GET	/api/tickets/:id.png	publicTicketRenderRateLimit
GET	/api/tickets/:id.svg	publicTicketRenderRateLimit
GET	/api/direct-tickets/:id.png	—
GET	/api/direct-tickets/:id.svg	—
GET	/api/direct-tickets/:id.email.pdf	—
GET	/api/direct-tickets/:id.pdf	—
GET	/api/organizers	requireRoles(["owner", "admin"])
POST	/api/organizers	requireRoles(["owner", "admin"])
POST	/api/organizers/:id	requireRoles(["owner", "admin"])
GET	/api/organizers/:id/financial-profile	requireRoles(["owner", "admin"])
POST	/api/organizers/:id/financial-profile	requireRoles(["owner", "admin"])
GET	/api/organization/financial-profile	requireRoles(["owner", "admin"])
POST	/api/organization/financial-profile	requireRoles(["owner", "admin"])
GET	/api/organizer-profile	requireAuth → requireEventScope({ queryKey: "event_id", allowDefault: true, allowCheckinAccess: false })
POST	/api/organizer-profile	requireRoles(["owner", "admin"]) → requireEventScope({ bodyKey: "event_id", allowDefault: true, allowCheckinAccess: false })
GET	/api/settings	requireAuth → requireEventScope({ queryKey: "event_id", allowDefault: true, allowCheckinAccess: false })
POST	/api/context/optimize	requireRoles(["owner", "admin"]) → requireEventScope({ bodyKey: "event_id", allowDefault: true, allowCheckinAccess: false })
POST	/api/settings	requireRoles(["owner", "admin"]) → requireEventScope({ bodyKey: "event_id", allowDefault: true, allowCheckinAccess: false })
GET	/api/admin/customers	requireRoles(["owner", "admin"])
GET	/api/admin/customers/attendee-roster.csv	requireRoles(["owner","admin"])
GET	/api/admin/customers/paid-bookings.csv	requireRoles(["owner","admin"])
DELETE	/api/admin/customers/:id	requireRoles(["owner", "admin"])
POST	/api/admin/customers/:id/resend-verification	requireRoles(["owner", "admin"]) → manualOutboundActionRateLimit
POST	/api/admin/customers/:id/manage	requireRoles(["owner","admin"]) → manualOutboundActionRateLimit
GET	/api/admin/email/status	requireRoles(["owner", "admin"])
POST	/api/admin/email/test	requireRoles(["owner", "admin"])
POST	/api/admin/email/broadcast/preview	requireRoles(["owner", "admin"]) → requireEventScope({ bodyKey: "event_id", allowDefault: true, allowCheckinAccess: false })
POST	/api/admin/email/broadcast	requireRoles(["owner", "admin"]) → requireEventScope({ bodyKey: "event_id", allowDefault: true, allowCheckinAccess: false }) → manualOutboundActionRateLimit
POST	/api/public-page/poster-upload	requireRoles(["owner", "admin"]) → requireEventScope({ queryKey: "event_id", allowDefault: true, allowCheckinAccess: false }) → express.raw({ type: ["image/png", "image/jpeg", "image/webp"], limit: PUBLIC_POSTER_MAX_BYTES })
POST	/api/public-page/media-upload	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ queryKey: "event_id", allowDefault: true, allowCheckinAccess: false }) → express.raw({ type: ["image/png", "image/jpeg", "image/webp"], limit: PUBLIC_EVENT_MEDIA_MAX_BYTES })
POST	/api/event-knowledge/reset	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ bodyKey: "event_id", allowDefault: true, allowCheckinAccess: false })
GET	/api/documents	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ queryKey: "event_id", allowDefault: true, allowCheckinAccess: false })
GET	/api/documents/:id/chunks	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ queryKey: "event_id", allowDefault: true, allowCheckinAccess: false })
GET	/api/documents/:id/embedding-preview	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ queryKey: "event_id", allowDefault: true, allowCheckinAccess: false })
POST	/api/documents/:id/embedding-enqueue	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ queryKey: "event_id", allowDefault: true, allowCheckinAccess: false }) → embeddingEnqueueRateLimit
GET	/api/documents/retrieval-debug	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ queryKey: "event_id", allowDefault: true, allowCheckinAccess: false }) → retrievalDebugRateLimit
POST	/api/documents	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ bodyKey: "event_id", allowDefault: true, allowCheckinAccess: false })
POST	/api/documents/:id/status	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ bodyKey: "event_id", allowDefault: false, allowCheckinAccess: false, queryKey: null })
GET	/api/public-inbox	requireRoles(["owner", "admin", "operator", "viewer"]) → requireEventScope({ queryKey: "event_id", allowDefault: true, allowCheckinAccess: false })
GET	/api/public-inbox/conversation	requireRoles(["owner", "admin", "operator", "viewer"]) → requireEventScope({ queryKey: "event_id", allowDefault: true, allowCheckinAccess: false })
POST	/api/public-inbox/reply	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ bodyKey: "event_id", allowDefault: true, allowCheckinAccess: false })
POST	/api/public-inbox/status	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ bodyKey: "event_id", allowDefault: true, allowCheckinAccess: false })
GET	/api/messages	requireRoles(["owner", "admin", "operator", "viewer"]) → requireEventScope({ queryKey: "event_id", allowDefault: true, allowCheckinAccess: false })
POST	/api/messages/manual-send	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ bodyKey: "event_id", allowDefault: true, allowCheckinAccess: false }) → manualOutboundActionRateLimit
POST	/api/messages/manual-retry-bot	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ bodyKey: "event_id", allowDefault: true, allowCheckinAccess: false }) → manualOutboundActionRateLimit
POST	/api/messages/runtime-reset	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ bodyKey: "event_id", allowDefault: false, allowCheckinAccess: false }) → manualOutboundActionRateLimit
GET	/api/ai-management/access	requireAuth
GET	/api/ai-management	requireAuth
GET	/api/ai-management/balance	requireAuth
POST	/api/ai-management	requireAuth
GET	/api/llm/models	requireRoles(["owner", "admin", "operator"]) → llmModelsRateLimit
GET	/api/llm/usage-summary	requireRoles(["owner", "admin"]) → requireEventScope({ queryKey: "event_id", allowDefault: true, allowCheckinAccess: false })
POST	/api/llm/attachments/image	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ queryKey: "event_id", allowDefault: true, allowCheckinAccess: false }) → llmChatRateLimit → express.raw({ type: ["image/png", "image/jpeg", "image/webp"], limit: ADMIN_AGENT_IMAGE_MAX_BYTES })
POST	/api/llm/chat	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ bodyKey: "event_id", allowDefault: true, allowCheckinAccess: false }) → llmChatRateLimit
POST	/api/admin-agent/history/reset	requireRoles(["owner", "admin", "operator"]) → adminAgentRateLimit
GET	/api/admin-agent/dashboard	requireRoles(["owner", "admin", "operator"])
POST	/api/admin-agent/attachments/image	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ queryKey: "event_id", allowDefault: true, allowCheckinAccess: false }) → adminAgentRateLimit → express.raw({ type: ["image/png", "image/jpeg", "image/webp"], limit: ADMIN_AGENT_IMAGE_MAX_BYTES })
POST	/api/admin-agent/chat	requireRoles(["owner", "admin", "operator"]) → requireEventScope({ bodyKey: "event_id", allowDefault: true, allowCheckinAccess: false }) → adminAgentRateLimit
POST	/api/admin-agent/telegram/webhook	webhookRateLimit
GET	/api/webhook	webhookRateLimit
POST	/api/webhook	webhookRateLimit
POST	/api/webhook/line	lineWebhookRateLimit
GET	/api/webhook/instagram	webhookRateLimit
POST	/api/webhook/instagram	webhookRateLimit
GET	/api/webhook/whatsapp	webhookRateLimit
POST	/api/webhook/whatsapp	webhookRateLimit
POST	/api/webhook/telegram/:botKey	webhookRateLimit
OPTIONS	/api/webchat/messages	—
OPTIONS	/api/webchat/attachments/image	—
GET	/api/webchat/config/:widgetKey	—
POST	/api/webchat/attachments/image	webChatRateLimit → express.raw({ type: ["image/png", "image/jpeg", "image/webp"], limit: INBOUND_CHANNEL_IMAGE_MAX_BYTES })
POST	/api/webchat/messages	webChatRateLimit
GET	*	—
```

## Dependency map

The composition root initializes the database and configured worker mode, then registers Helmet, permissions policy, JSON parsing with the raw-body verifier, static media rules, staff/customer/check-in session attachment, CSRF cookies and enforcement, and the application routes. Production static and SPA fallback handlers are still last. Queue workers, expiry, proof retention and scheduled Agent checks retain their original start and shutdown owners.

| Module | Permissions and scope | Validation and response contract |
| --- | --- | --- |
| `staffProfile` | Current staff session, auth and application CSRF | Name length/control characters and supported locale/timezone. Public staff serialization and preferences envelope. |
| `customerAccount` | Current customer session and customer CSRF | Customer-owned export and notification preferences. Existing consent timestamps, audit events and serialized payloads. |
| `eventTranslation` | Owner/admin with route-param event scope | Fingerprint and compare-and-set protect the saved snapshot. Scoped translation uses the existing OpenRouter gateway, segment limits and validation. |
| `channelCatalog` | Staff-authenticated platforms. Owner/admin for catalog and token view. Administrator and organizer checks remain in place. | Platform validation, sanitized channel catalog, audited token reveal and no-store. Mutations and provider webhooks stay in the composition root. |
| `notifications` | Paid notification roles are owner/admin/operator. Explicit event ID from the route and no check-in token. | User/event/organization-scoped acknowledgement, ID and activity pagination limits, private no-store summary/state. |
| `paidTransferReports` | Owner/admin with explicit paid event scope | Bangkok day bounds, organization-scoped transfers/proof lookup, escaped CSV and PDF, PDF audit and browser teardown. |
| `registrationRead` | Existing roster allowlist and query/default event scope | Keeps legacy and paginated payloads, search/sort/status parsing and pagination/count headers. The read service owns page assembly. |
| `aiManagement` | Current staff session plus owning-organization/delegation checks. Model catalog has its existing rate limiter. Legacy usage retains event scope. | Validated assignments, owner-only grants, usage and provider responses, no-store and settings audit. |
| `adminAgentWorkspace` | Existing owner/admin/operator roles. History reset rate-limited. Dashboard filters assigned events. | Current-user history reset and audit, dashboard response from the existing service. |
