import type { OpenAPIV3 } from 'openapi-types'
import { config } from './config'

// ---------------------------------------------------------------------------
// Reusable schema components
// ---------------------------------------------------------------------------

const UserSchema: OpenAPIV3.SchemaObject = {
    type: 'object',
    properties: {
        id: {
            type: 'string',
            format: 'uuid',
            description: 'Unique user identifier',
        },
        email: {
            type: 'string',
            format: 'email',
        },
        name: {
            type: 'string',
        },
        roles: {
            type: 'array',
            items: {
                type: 'string',
                enum: ['buyer', 'seller', 'admin'],
            },
        },
        created_at: {
            type: 'string',
            format: 'date-time',
        },
        seller_application: {
            allOf: [{ $ref: '#/components/schemas/SellerApplicationSummary' }],
            nullable: true,
        },
    },
    required: ['id', 'email', 'name', 'roles', 'created_at', 'seller_application'],
}

const ErrorSchema: OpenAPIV3.SchemaObject = {
    type: 'object',
    properties: {
        error: { type: 'string' },
    },
    required: ['error'],
}

const MessageSchema: OpenAPIV3.SchemaObject = {
    type: 'object',
    properties: {
        message: { type: 'string' },
    },
    required: ['message'],
}

const RoomSchema: OpenAPIV3.SchemaObject = {
    type: 'object',
    properties: {
        id: {
            type: 'string',
            format: 'uuid',
            description: 'Unique room identifier',
        },
        status: {
            type: 'string',
            enum: ['waiting', 'active', 'closed'],
        },
        first_bid_at: {
            type: 'string',
            format: 'date-time',
            nullable: true,
            description: 'Timestamp of the first bid placed in this room, null if no bids yet',
        },
        created_at: {
            type: 'string',
            format: 'date-time',
        },
        closed_at: {
            type: 'string',
            format: 'date-time',
            nullable: true,
            description: 'Timestamp when the room was closed, null if still open',
        },
        winner_participant_id: {
            type: 'string',
            format: 'uuid',
            nullable: true,
            description: 'Participant ID of the winner, null if the room is not yet closed',
        },
        winning_bid_id: {
            type: 'string',
            format: 'uuid',
            nullable: true,
            description: 'Bid ID of the winning bid, null if the room is not yet closed',
        },
    },
    required: ['id', 'status', 'first_bid_at', 'created_at', 'closed_at', 'winner_participant_id', 'winning_bid_id'],
}

const ParticipantSchema: OpenAPIV3.SchemaObject = {
    type: 'object',
    properties: {
        id: {
            type: 'string',
            format: 'uuid',
            description: 'Unique participant identifier',
        },
        room_id: {
            type: 'string',
            format: 'uuid',
        },
        user_id: {
            type: 'string',
            format: 'uuid',
        },
        screen_name: {
            type: 'string',
            description: 'Display name chosen when joining the room',
        },
        paddle_number: {
            type: 'integer',
            description: 'Auto-assigned paddle number unique within the room',
        },
        joined_at: {
            type: 'string',
            format: 'date-time',
        },
        is_active: {
            type: 'boolean',
            description: 'False once the participant has left the room',
        },
    },
    required: ['id', 'room_id', 'user_id', 'screen_name', 'paddle_number', 'joined_at', 'is_active'],
}

const BidSchema: OpenAPIV3.SchemaObject = {
    type: 'object',
    properties: {
        id: {
            type: 'string',
            format: 'uuid',
            description: 'Unique bid identifier',
        },
        room_id: {
            type: 'string',
            format: 'uuid',
        },
        participant_id: {
            type: 'string',
            format: 'uuid',
        },
        amount: {
            type: 'string',
            pattern: '^\\d+(\\.\\d{1,2})?$',
            description: 'Bid amount as a decimal string (e.g. "150.00")',
        },
        source: {
            type: 'string',
            enum: ['button', 'typed', 'voice'],
            description: 'How the bid was submitted',
        },
        created_at: {
            type: 'string',
            format: 'date-time',
        },
        is_valid: {
            type: 'boolean',
            description: 'Whether this bid is currently considered valid',
        },
    },
    required: ['id', 'room_id', 'participant_id', 'amount', 'source', 'created_at', 'is_valid'],
}

const ValidationErrorSchema: OpenAPIV3.SchemaObject = {
    type: 'object',
    properties: {
        error: { type: 'string' },
        issues: {
            type: 'array',
            items: {
                type: 'object',
                properties: {
                    path: {
                        type: 'array',
                        items: { type: 'string' },
                    },
                    message: { type: 'string' },
                },
                required: ['path', 'message'],
            },
        },
    },
    required: ['error'],
}

const SellerApplicationSummarySchema: OpenAPIV3.SchemaObject = {
    type: 'object',
    properties: {
        id: {
            type: 'string',
            format: 'uuid',
        },
        status: {
            type: 'string',
            enum: ['pending', 'approved', 'rejected'],
        },
        rejection_reason: {
            type: 'string',
            nullable: true,
        },
        submitted_at: {
            type: 'string',
            format: 'date-time',
        },
        reviewed_at: {
            type: 'string',
            format: 'date-time',
            nullable: true,
        },
    },
    required: ['id', 'status', 'rejection_reason', 'submitted_at', 'reviewed_at'],
}

const SellerApplicationSchema: OpenAPIV3.SchemaObject = {
    type: 'object',
    properties: {
        id: {
            type: 'string',
            format: 'uuid',
        },
        user_id: {
            type: 'string',
            format: 'uuid',
        },
        full_name: {
            type: 'string',
        },
        date_of_birth: {
            type: 'string',
            format: 'date',
        },
        address_line1: {
            type: 'string',
        },
        address_line2: {
            type: 'string',
            nullable: true,
        },
        city: {
            type: 'string',
        },
        state: {
            type: 'string',
        },
        postal_code: {
            type: 'string',
        },
        country: {
            type: 'string',
        },
        phone: {
            type: 'string',
        },
        attested_name: {
            type: 'string',
        },
        accepted_terms: {
            type: 'boolean',
        },
        status: {
            type: 'string',
            enum: ['pending', 'approved', 'rejected'],
        },
        rejection_reason: {
            type: 'string',
            nullable: true,
        },
        submitted_at: {
            type: 'string',
            format: 'date-time',
        },
        updated_at: {
            type: 'string',
            format: 'date-time',
        },
        reviewed_at: {
            type: 'string',
            format: 'date-time',
            nullable: true,
        },
        reviewed_by_user_id: {
            type: 'string',
            format: 'uuid',
            nullable: true,
        },
        attested_at: {
            type: 'string',
            format: 'date-time',
        },
    },
    required: [
        'id',
        'user_id',
        'full_name',
        'date_of_birth',
        'address_line1',
        'address_line2',
        'city',
        'state',
        'postal_code',
        'country',
        'phone',
        'attested_name',
        'accepted_terms',
        'status',
        'rejection_reason',
        'submitted_at',
        'updated_at',
        'reviewed_at',
        'reviewed_by_user_id',
        'attested_at',
    ],
}

const SellerApplicationAdminSchema: OpenAPIV3.SchemaObject = {
    allOf: [
        { $ref: '#/components/schemas/SellerApplication' },
        {
            type: 'object',
            properties: {
                user: {
                    type: 'object',
                    properties: {
                        id: { type: 'string', format: 'uuid' },
                        email: { type: 'string', format: 'email' },
                        name: { type: 'string' },
                        roles: {
                            type: 'array',
                            items: { type: 'string', enum: ['buyer', 'seller', 'admin'] },
                        },
                    },
                    required: ['id', 'email', 'name', 'roles'],
                },
            },
            required: ['user'],
        },
    ],
}

// ---------------------------------------------------------------------------
// Request body schemas
// ---------------------------------------------------------------------------

const RegisterRequestBody: OpenAPIV3.SchemaObject = {
    type: 'object',
    properties: {
        name: {
            type: 'string',
            minLength: 1,
            description: 'Display name — must not be blank',
        },
        email: {
            type: 'string',
            format: 'email',
        },
        password: {
            type: 'string',
            minLength: 8,
            format: 'password',
        },
    },
    required: ['name', 'email', 'password'],
}

const LoginRequestBody: OpenAPIV3.SchemaObject = {
    type: 'object',
    properties: {
        email: {
            type: 'string',
            format: 'email',
        },
        password: {
            type: 'string',
            minLength: 1,
            format: 'password',
        },
    },
    required: ['email', 'password'],
}

const ForgotPasswordRequestBody: OpenAPIV3.SchemaObject = {
    type: 'object',
    properties: {
        email: {
            type: 'string',
            format: 'email',
        },
    },
    required: ['email'],
}

const JoinRoomRequestBody: OpenAPIV3.SchemaObject = {
    type: 'object',
    properties: {
        screen_name: {
            type: 'string',
            minLength: 1,
            maxLength: 100,
            description: 'Display name shown to other participants in the room',
        },
    },
    required: ['screen_name'],
}

const PlaceBidRequestBody: OpenAPIV3.SchemaObject = {
    type: 'object',
    properties: {
        amount: {
            type: 'string',
            pattern: '^\\d+(\\.\\d{1,2})?$',
            description: 'Bid amount as a decimal string — must exceed the current highest valid bid',
        },
        source: {
            type: 'string',
            enum: ['button', 'typed', 'voice'],
            description: 'How the bid was submitted',
        },
    },
    required: ['amount', 'source'],
}

const CloseRoomRequestBody: OpenAPIV3.SchemaObject = {
    type: 'object',
    properties: {
        winning_bid_id: {
            type: 'string',
            format: 'uuid',
            description: 'ID of the winning bid — must belong to this room',
        },
    },
    required: ['winning_bid_id'],
}

const ResetPasswordRequestBody: OpenAPIV3.SchemaObject = {
    type: 'object',
    properties: {
        email: {
            type: 'string',
            format: 'email',
        },
        token: {
            type: 'string',
            minLength: 1,
            description: 'The reset token received via email',
        },
        new_password: {
            type: 'string',
            minLength: 8,
            format: 'password',
        },
    },
    required: ['email', 'token', 'new_password'],
}

const SubmitSellerApplicationRequestBody: OpenAPIV3.SchemaObject = {
    type: 'object',
    properties: {
        full_name: { type: 'string' },
        date_of_birth: {
            type: 'string',
            format: 'date',
        },
        address_line1: { type: 'string' },
        address_line2: {
            type: 'string',
            nullable: true,
        },
        city: { type: 'string' },
        state: { type: 'string' },
        postal_code: { type: 'string' },
        country: { type: 'string' },
        phone: { type: 'string' },
        attested_name: { type: 'string' },
        accepted_terms: { type: 'boolean', enum: [true] },
    },
    required: [
        'full_name',
        'date_of_birth',
        'address_line1',
        'city',
        'state',
        'postal_code',
        'country',
        'phone',
        'attested_name',
        'accepted_terms',
    ],
}

const RejectSellerApplicationRequestBody: OpenAPIV3.SchemaObject = {
    type: 'object',
    properties: {
        reason: {
            type: 'string',
            nullable: true,
        },
    },
}

// ---------------------------------------------------------------------------
// Shared response references
// ---------------------------------------------------------------------------

const unauthorizedResponse: OpenAPIV3.ResponseObject = {
    description: 'Unauthorized',
    content: {
        'application/json': {
            schema: { $ref: '#/components/schemas/Error' },
            example: { error: 'Invalid or expired token' },
        },
    },
}

const validationErrorResponse: OpenAPIV3.ResponseObject = {
    description: 'Validation error — one or more fields failed schema validation',
    content: {
        'application/json': {
            schema: { $ref: '#/components/schemas/ValidationError' },
        },
    },
}

const internalErrorResponse: OpenAPIV3.ResponseObject = {
    description: 'Internal server error',
    content: {
        'application/json': {
            schema: { $ref: '#/components/schemas/Error' },
            example: { error: 'Internal server error' },
        },
    },
}

// ---------------------------------------------------------------------------
// Full OpenAPI 3.0 document
// ---------------------------------------------------------------------------

export const swaggerDocument: OpenAPIV3.Document = {
    openapi: '3.0.3',
    info: {
        title: 'Backend API',
        version: '1.0.0',
        description:
            'Authentication and auction room endpoints. ' +
            'Access tokens expire after 15 minutes; refresh tokens expire after 7 days. ' +
            'The refresh token is delivered and read exclusively via an HttpOnly cookie.',
    },
    servers: [
        {
            url: `http://localhost:${config.port}${config.apiBasePath}`,
            description: 'Local development server',
        },
    ],
    components: {
        securitySchemes: {
            bearerAuth: {
                type: 'http',
                scheme: 'bearer',
                bearerFormat: 'JWT',
                description:
                    'Include the access token obtained from /auth/login or /auth/refresh in the Authorization header.',
            },
        },
        schemas: {
            User: UserSchema,
            SellerApplicationSummary: SellerApplicationSummarySchema,
            SellerApplication: SellerApplicationSchema,
            SellerApplicationAdmin: SellerApplicationAdminSchema,
            Room: RoomSchema,
            Participant: ParticipantSchema,
            Bid: BidSchema,
            Error: ErrorSchema,
            Message: MessageSchema,
            ValidationError: ValidationErrorSchema,
            RegisterRequest: RegisterRequestBody,
            LoginRequest: LoginRequestBody,
            ForgotPasswordRequest: ForgotPasswordRequestBody,
            ResetPasswordRequest: ResetPasswordRequestBody,
            SubmitSellerApplicationRequest: SubmitSellerApplicationRequestBody,
            RejectSellerApplicationRequest: RejectSellerApplicationRequestBody,
            JoinRoomRequest: JoinRoomRequestBody,
            PlaceBidRequest: PlaceBidRequestBody,
            CloseRoomRequest: CloseRoomRequestBody,
        },
    },
    paths: {
        '/health': {
            get: {
                tags: ['System'],
                summary: 'Health check',
                description: 'Returns a simple status payload when the API is running.',
                responses: {
                    '200': {
                        description: 'API is healthy',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        status: { type: 'string' },
                                    },
                                    required: ['status'],
                                },
                                example: { status: 'ok' },
                            },
                        },
                    },
                },
            },
        },

        '/auth/register': {
            post: {
                tags: ['Auth'],
                summary: 'Register a new account',
                description:
                    'Creates a new user account. To prevent email enumeration, the response is identical ' +
                    'whether the email is already registered or not.',
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/RegisterRequest' },
                            example: {
                                name: 'Jane Smith',
                                email: 'jane@example.com',
                                password: 'supersecret123',
                            },
                        },
                    },
                },
                responses: {
                    '201': {
                        description: 'Account created (or silently ignored if email already exists)',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/Message' },
                                example: {
                                    message: 'If that email is available, your account has been created.',
                                },
                            },
                        },
                    },
                    '422': validationErrorResponse,
                    '429': {
                        description: 'Too many registration attempts — rate limit exceeded',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/Error' },
                                example: { error: 'Too many requests, please try again later.' },
                            },
                        },
                    },
                    '500': internalErrorResponse,
                },
            },
        },

        '/auth/login': {
            post: {
                tags: ['Auth'],
                summary: 'Log in and obtain tokens',
                description:
                    'Authenticates the user and returns a short-lived access token in the response body ' +
                    'and a long-lived refresh token as an HttpOnly cookie.',
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/LoginRequest' },
                            example: {
                                email: 'jane@example.com',
                                password: 'supersecret123',
                            },
                        },
                    },
                },
                responses: {
                    '200': {
                        description: 'Login successful',
                        headers: {
                            'Set-Cookie': {
                                description:
                                    'HttpOnly refresh token cookie (`refresh_token`). ' +
                                    'Sent automatically by the browser on subsequent requests.',
                                schema: { type: 'string' },
                            },
                        },
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        accessToken: { type: 'string' },
                                        user: { $ref: '#/components/schemas/User' },
                                    },
                                    required: ['accessToken', 'user'],
                                },
                                example: {
                                    accessToken: 'eyJhbGciOiJIUzI1NiJ9…',
                                    user: {
                                        id: '018e1234-5678-7abc-def0-0123456789ab',
                                        email: 'jane@example.com',
                                        name: 'Jane Smith',
                                        roles: ['buyer'],
                                        created_at: '2026-03-01T12:00:00.000Z',
                                        seller_application: null,
                                    },
                                },
                            },
                        },
                    },
                    '401': {
                        description: 'Invalid email or password',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/Error' },
                                example: { error: 'Invalid email or password' },
                            },
                        },
                    },
                    '422': validationErrorResponse,
                    '429': {
                        description: 'Too many login attempts — rate limit exceeded',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/Error' },
                                example: { error: 'Too many requests, please try again later.' },
                            },
                        },
                    },
                    '500': internalErrorResponse,
                },
            },
        },

        '/auth/refresh': {
            post: {
                tags: ['Auth'],
                summary: 'Rotate tokens using the refresh cookie',
                description:
                    'Issues a new access token and rotates the refresh token. ' +
                    'The current refresh token must be present in the `refresh_token` HttpOnly cookie. ' +
                    'Both tokens are invalidated if the cookie is missing or the token is expired.',
                responses: {
                    '200': {
                        description: 'Tokens rotated successfully',
                        headers: {
                            'Set-Cookie': {
                                description: 'New rotated refresh token cookie.',
                                schema: { type: 'string' },
                            },
                        },
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        accessToken: { type: 'string' },
                                    },
                                    required: ['accessToken'],
                                },
                                example: { accessToken: 'eyJhbGciOiJIUzI1NiJ9…' },
                            },
                        },
                    },
                    '401': {
                        description: 'Refresh token missing, invalid, or expired',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/Error' },
                                examples: {
                                    missing: {
                                        summary: 'Cookie absent',
                                        value: { error: 'No refresh token provided' },
                                    },
                                    invalid: {
                                        summary: 'Token invalid or expired',
                                        value: { error: 'Invalid or expired refresh token' },
                                    },
                                },
                            },
                        },
                    },
                    '500': internalErrorResponse,
                },
            },
        },

        '/auth/logout': {
            post: {
                tags: ['Auth'],
                summary: 'Log out the current session',
                description:
                    'Clears the refresh token cookie. The client is responsible for discarding ' +
                    'the access token locally. No request body or authentication header is required.',
                responses: {
                    '200': {
                        description: 'Logged out successfully',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/Message' },
                                example: { message: 'Logged out successfully' },
                            },
                        },
                    },
                    '500': internalErrorResponse,
                },
            },
        },

        '/auth/me': {
            get: {
                tags: ['Auth'],
                summary: 'Hydrate the current session',
                description:
                    'Returns the current user and an access token for frontend hydration. ' +
                    'Accepts either a valid Bearer access token or the `refresh_token` HttpOnly cookie. ' +
                    'When hydrated from the cookie, the refresh token is rotated.',
                responses: {
                    '200': {
                        description: 'Authenticated session payload',
                        headers: {
                            'Set-Cookie': {
                                description:
                                    'Present when the session is hydrated from the refresh cookie and the cookie is rotated.',
                                schema: { type: 'string' },
                            },
                        },
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        accessToken: { type: 'string' },
                                        user: { $ref: '#/components/schemas/User' },
                                    },
                                    required: ['accessToken', 'user'],
                                },
                                example: {
                                    accessToken: 'eyJhbGciOiJIUzI1NiJ9…',
                                    user: {
                                        id: '018e1234-5678-7abc-def0-0123456789ab',
                                        email: 'jane@example.com',
                                        name: 'Jane Smith',
                                        roles: ['buyer'],
                                        created_at: '2026-03-01T12:00:00.000Z',
                                        seller_application: {
                                            id: '018e4444-5555-6666-7777-0123456789ab',
                                            status: 'pending',
                                            rejection_reason: null,
                                            submitted_at: '2026-03-02T12:00:00.000Z',
                                            reviewed_at: null,
                                        },
                                    },
                                },
                            },
                        },
                    },
                    '401': unauthorizedResponse,
                    '500': internalErrorResponse,
                },
            },
        },

        '/auth/forgot-password': {
            post: {
                tags: ['Auth'],
                summary: 'Request a password reset email',
                description:
                    'Sends a password reset link to the given email address. ' +
                    'The response is intentionally identical whether the email is registered or not, ' +
                    'to prevent user enumeration. Reset tokens expire after 1 hour.',
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/ForgotPasswordRequest' },
                            example: { email: 'jane@example.com' },
                        },
                    },
                },
                responses: {
                    '200': {
                        description: 'Reset email dispatched (or silently ignored if email is not registered)',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/Message' },
                                example: {
                                    message: 'If that email is registered, you will receive a reset link.',
                                },
                            },
                        },
                    },
                    '422': validationErrorResponse,
                    '429': {
                        description: 'Too many reset attempts — rate limit exceeded',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/Error' },
                                example: { error: 'Too many requests, please try again later.' },
                            },
                        },
                    },
                    '500': internalErrorResponse,
                },
            },
        },

        '/auth/reset-password': {
            post: {
                tags: ['Auth'],
                summary: 'Reset password using the emailed token',
                description:
                    'Resets the user\'s password. Requires the email address, the reset token from ' +
                    'the password reset email, and the new desired password. ' +
                    'Consumes the token and invalidates any other outstanding reset tokens for that user.',
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/ResetPasswordRequest' },
                            example: {
                                email: 'jane@example.com',
                                token: 'a1b2c3d4e5f6…',
                                new_password: 'newpassword456',
                            },
                        },
                    },
                },
                responses: {
                    '200': {
                        description: 'Password reset successfully',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/Message' },
                                example: { message: 'Password has been reset. Please log in.' },
                            },
                        },
                    },
                    '400': {
                        description: 'Invalid or expired reset token, or email/token mismatch',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/Error' },
                                example: { error: 'Invalid or expired reset link' },
                            },
                        },
                    },
                    '422': validationErrorResponse,
                    '429': {
                        description: 'Too many reset attempts — rate limit exceeded',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/Error' },
                                example: { error: 'Too many requests, please try again later.' },
                            },
                        },
                    },
                    '500': internalErrorResponse,
                },
            },
        },

        '/seller-applications': {
            post: {
                tags: ['Seller Applications'],
                summary: 'Submit or resubmit a seller application',
                description:
                    'Allows an authenticated buyer to submit seller verification details. ' +
                    'Rejected applications may be resubmitted; pending or approved applications cannot.',
                security: [{ bearerAuth: [] }],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/SubmitSellerApplicationRequest' },
                            example: {
                                full_name: 'Jane Smith',
                                date_of_birth: '1992-06-15',
                                address_line1: '123 Main St',
                                address_line2: 'Apt 4B',
                                city: 'Chicago',
                                state: 'IL',
                                postal_code: '60601',
                                country: 'US',
                                phone: '+1 312 555 0100',
                                attested_name: 'Jane Smith',
                                accepted_terms: true,
                            },
                        },
                    },
                },
                responses: {
                    '201': {
                        description: 'Seller application created',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        application: { $ref: '#/components/schemas/SellerApplication' },
                                    },
                                    required: ['application'],
                                },
                            },
                        },
                    },
                    '200': {
                        description: 'Rejected seller application resubmitted',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        application: { $ref: '#/components/schemas/SellerApplication' },
                                    },
                                    required: ['application'],
                                },
                            },
                        },
                    },
                    '400': validationErrorResponse,
                    '401': unauthorizedResponse,
                    '409': {
                        description: 'Application cannot be submitted in the current user state',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/Error' },
                                examples: {
                                    pending: {
                                        summary: 'Application already pending',
                                        value: { error: 'A seller application is already pending review' },
                                    },
                                    roleConflict: {
                                        summary: 'Caller is not a buyer',
                                        value: { error: 'Only buyers can apply to become sellers' },
                                    },
                                },
                            },
                        },
                    },
                    '500': internalErrorResponse,
                },
            },
            get: {
                tags: ['Seller Applications'],
                summary: 'List seller applications',
                description: 'Lists seller applications for admins. Defaults to pending applications when no status filter is provided.',
                security: [{ bearerAuth: [] }],
                parameters: [
                    {
                        name: 'status',
                        in: 'query',
                        required: false,
                        description: 'Filter applications by review status',
                        schema: {
                            type: 'string',
                            enum: ['pending', 'approved', 'rejected'],
                        },
                    },
                ],
                responses: {
                    '200': {
                        description: 'List of seller applications',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        applications: {
                                            type: 'array',
                                            items: { $ref: '#/components/schemas/SellerApplicationAdmin' },
                                        },
                                    },
                                    required: ['applications'],
                                },
                            },
                        },
                    },
                    '400': {
                        description: 'Invalid status filter',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/Error' },
                                example: { error: 'Invalid status filter' },
                            },
                        },
                    },
                    '401': unauthorizedResponse,
                    '403': {
                        description: 'Forbidden',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/Error' },
                                example: { error: 'Forbidden' },
                            },
                        },
                    },
                    '500': internalErrorResponse,
                },
            },
        },

        '/seller-applications/me': {
            get: {
                tags: ['Seller Applications'],
                summary: 'Get the current user seller application',
                security: [{ bearerAuth: [] }],
                responses: {
                    '200': {
                        description: 'Current user seller application or null',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        application: {
                                            allOf: [{ $ref: '#/components/schemas/SellerApplication' }],
                                            nullable: true,
                                        },
                                    },
                                    required: ['application'],
                                },
                            },
                        },
                    },
                    '401': unauthorizedResponse,
                    '500': internalErrorResponse,
                },
            },
        },

        '/seller-applications/{applicationId}': {
            get: {
                tags: ['Seller Applications'],
                summary: 'Get a seller application by ID',
                security: [{ bearerAuth: [] }],
                parameters: [
                    {
                        name: 'applicationId',
                        in: 'path',
                        required: true,
                        schema: { type: 'string', format: 'uuid' },
                    },
                ],
                responses: {
                    '200': {
                        description: 'Seller application detail',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        application: { $ref: '#/components/schemas/SellerApplicationAdmin' },
                                    },
                                    required: ['application'],
                                },
                            },
                        },
                    },
                    '401': unauthorizedResponse,
                    '403': {
                        description: 'Forbidden',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/Error' },
                                example: { error: 'Forbidden' },
                            },
                        },
                    },
                    '404': {
                        description: 'Seller application not found',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/Error' },
                                example: { error: 'Seller application not found' },
                            },
                        },
                    },
                    '500': internalErrorResponse,
                },
            },
        },

        '/seller-applications/{applicationId}/approve': {
            patch: {
                tags: ['Seller Applications'],
                summary: 'Approve a seller application',
                security: [{ bearerAuth: [] }],
                parameters: [
                    {
                        name: 'applicationId',
                        in: 'path',
                        required: true,
                        schema: { type: 'string', format: 'uuid' },
                    },
                ],
                responses: {
                    '200': {
                        description: 'Seller application approved',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        application: { $ref: '#/components/schemas/SellerApplicationAdmin' },
                                    },
                                    required: ['application'],
                                },
                            },
                        },
                    },
                    '401': unauthorizedResponse,
                    '403': {
                        description: 'Forbidden',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/Error' },
                                example: { error: 'Forbidden' },
                            },
                        },
                    },
                    '404': {
                        description: 'Seller application not found',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/Error' },
                                example: { error: 'Seller application not found' },
                            },
                        },
                    },
                    '409': {
                        description: 'Application is not pending',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/Error' },
                                example: { error: 'Only pending applications can be approved' },
                            },
                        },
                    },
                    '500': internalErrorResponse,
                },
            },
        },

        '/seller-applications/{applicationId}/reject': {
            patch: {
                tags: ['Seller Applications'],
                summary: 'Reject a seller application',
                security: [{ bearerAuth: [] }],
                parameters: [
                    {
                        name: 'applicationId',
                        in: 'path',
                        required: true,
                        schema: { type: 'string', format: 'uuid' },
                    },
                ],
                requestBody: {
                    required: false,
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/RejectSellerApplicationRequest' },
                            example: {
                                reason: 'Please provide a complete mailing address.',
                            },
                        },
                    },
                },
                responses: {
                    '200': {
                        description: 'Seller application rejected',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        application: { $ref: '#/components/schemas/SellerApplicationAdmin' },
                                    },
                                    required: ['application'],
                                },
                            },
                        },
                    },
                    '400': validationErrorResponse,
                    '401': unauthorizedResponse,
                    '403': {
                        description: 'Forbidden',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/Error' },
                                example: { error: 'Forbidden' },
                            },
                        },
                    },
                    '404': {
                        description: 'Seller application not found',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/Error' },
                                example: { error: 'Seller application not found' },
                            },
                        },
                    },
                    '409': {
                        description: 'Application is not pending',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/Error' },
                                example: { error: 'Only pending applications can be rejected' },
                            },
                        },
                    },
                    '500': internalErrorResponse,
                },
            },
        },

        '/rooms': {
            post: {
                tags: ['Rooms'],
                summary: 'Create a new auction room',
                description: 'Creates a new room in `waiting` status. Requires the `seller` or `admin` role assignment.',
                security: [{ bearerAuth: [] }],
                responses: {
                    '201': {
                        description: 'Room created',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        room: { $ref: '#/components/schemas/Room' },
                                    },
                                    required: ['room'],
                                },
                            },
                        },
                    },
                    '401': unauthorizedResponse,
                    '403': {
                        description: 'Forbidden',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/Error' },
                                example: { error: 'Forbidden' },
                            },
                        },
                    },
                    '500': internalErrorResponse,
                },
            },
            get: {
                tags: ['Rooms'],
                summary: 'List auction rooms',
                description: 'Returns all rooms, optionally filtered by status.',
                security: [{ bearerAuth: [] }],
                parameters: [
                    {
                        name: 'status',
                        in: 'query',
                        required: false,
                        description: 'Filter rooms by status',
                        schema: {
                            type: 'string',
                            enum: ['waiting', 'active', 'closed'],
                        },
                    },
                ],
                responses: {
                    '200': {
                        description: 'List of rooms',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        rooms: {
                                            type: 'array',
                                            items: { $ref: '#/components/schemas/Room' },
                                        },
                                    },
                                    required: ['rooms'],
                                },
                            },
                        },
                    },
                    '401': unauthorizedResponse,
                    '500': internalErrorResponse,
                },
            },
        },

        '/rooms/{roomId}': {
            get: {
                tags: ['Rooms'],
                summary: 'Get a room by ID',
                security: [{ bearerAuth: [] }],
                parameters: [
                    {
                        name: 'roomId',
                        in: 'path',
                        required: true,
                        description: 'UUID of the auction room',
                        schema: { type: 'string', format: 'uuid' },
                    },
                ],
                responses: {
                    '200': {
                        description: 'Room details',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        room: { $ref: '#/components/schemas/Room' },
                                    },
                                    required: ['room'],
                                },
                            },
                        },
                    },
                    '401': unauthorizedResponse,
                    '404': {
                        description: 'Room not found',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/Error' },
                                example: { error: 'Room not found' },
                            },
                        },
                    },
                    '500': internalErrorResponse,
                },
            },
        },

        '/rooms/{roomId}/activate': {
            patch: {
                tags: ['Rooms'],
                summary: 'Activate a waiting room',
                description: 'Moves a room from `waiting` to `active`. Requires the `seller` or `admin` role assignment.',
                security: [{ bearerAuth: [] }],
                parameters: [
                    {
                        name: 'roomId',
                        in: 'path',
                        required: true,
                        description: 'UUID of the auction room',
                        schema: { type: 'string', format: 'uuid' },
                    },
                ],
                responses: {
                    '200': {
                        description: 'Room activated',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        room: { $ref: '#/components/schemas/Room' },
                                    },
                                    required: ['room'],
                                },
                            },
                        },
                    },
                    '401': unauthorizedResponse,
                    '403': {
                        description: 'Forbidden',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/Error' },
                                example: { error: 'Forbidden' },
                            },
                        },
                    },
                    '404': {
                        description: 'Room not found',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/Error' },
                                example: { error: 'Room not found' },
                            },
                        },
                    },
                    '500': internalErrorResponse,
                },
            },
        },

        '/rooms/{roomId}/close': {
            patch: {
                tags: ['Rooms'],
                summary: 'Close a room and record the winning bid',
                description: 'Closes the room and records the winning bid. Requires the `seller` or `admin` role assignment.',
                security: [{ bearerAuth: [] }],
                parameters: [
                    {
                        name: 'roomId',
                        in: 'path',
                        required: true,
                        description: 'UUID of the auction room',
                        schema: { type: 'string', format: 'uuid' },
                    },
                ],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/CloseRoomRequest' },
                            example: { winning_bid_id: '018e9999-aaaa-7bbb-cccc-0123456789ab' },
                        },
                    },
                },
                responses: {
                    '200': {
                        description: 'Room closed',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        room: { $ref: '#/components/schemas/Room' },
                                    },
                                    required: ['room'],
                                },
                            },
                        },
                    },
                    '401': unauthorizedResponse,
                    '403': {
                        description: 'Forbidden',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/Error' },
                                example: { error: 'Forbidden' },
                            },
                        },
                    },
                    '404': {
                        description: 'Room not found or bid does not belong to this room',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/Error' },
                                example: { error: 'Room not found or bid does not belong to this room' },
                            },
                        },
                    },
                    '422': validationErrorResponse,
                    '500': internalErrorResponse,
                },
            },
        },

        '/rooms/{roomId}/participants': {
            post: {
                tags: ['Participants'],
                summary: 'Join an auction room',
                security: [{ bearerAuth: [] }],
                parameters: [
                    {
                        name: 'roomId',
                        in: 'path',
                        required: true,
                        description: 'UUID of the auction room',
                        schema: { type: 'string', format: 'uuid' },
                    },
                ],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/JoinRoomRequest' },
                            example: { screen_name: 'Bidder 7' },
                        },
                    },
                },
                responses: {
                    '201': {
                        description: 'Joined room successfully',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        participant: { $ref: '#/components/schemas/Participant' },
                                    },
                                    required: ['participant'],
                                },
                            },
                        },
                    },
                    '401': unauthorizedResponse,
                    '409': {
                        description: 'User has already joined this room',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/Error' },
                                example: { error: 'You have already joined this room' },
                            },
                        },
                    },
                    '422': validationErrorResponse,
                    '500': internalErrorResponse,
                },
            },
            get: {
                tags: ['Participants'],
                summary: 'List active participants in a room',
                security: [{ bearerAuth: [] }],
                parameters: [
                    {
                        name: 'roomId',
                        in: 'path',
                        required: true,
                        description: 'UUID of the auction room',
                        schema: { type: 'string', format: 'uuid' },
                    },
                ],
                responses: {
                    '200': {
                        description: 'List of active participants',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        participants: {
                                            type: 'array',
                                            items: { $ref: '#/components/schemas/Participant' },
                                        },
                                    },
                                    required: ['participants'],
                                },
                            },
                        },
                    },
                    '401': unauthorizedResponse,
                    '500': internalErrorResponse,
                },
            },
        },

        '/rooms/{roomId}/participants/me': {
            delete: {
                tags: ['Participants'],
                summary: 'Leave an auction room',
                description: 'Sets the caller\'s participant record to `is_active: false`. This operation is idempotent.',
                security: [{ bearerAuth: [] }],
                parameters: [
                    {
                        name: 'roomId',
                        in: 'path',
                        required: true,
                        description: 'UUID of the auction room',
                        schema: { type: 'string', format: 'uuid' },
                    },
                ],
                responses: {
                    '200': {
                        description: 'Left room successfully',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/Message' },
                                example: { message: 'Left room successfully' },
                            },
                        },
                    },
                    '401': unauthorizedResponse,
                    '500': internalErrorResponse,
                },
            },
        },

        '/rooms/{roomId}/bids': {
            post: {
                tags: ['Bids'],
                summary: 'Place a bid in a room',
                description:
                    'Places a bid on behalf of the authenticated user. The room must be active, ' +
                    'the caller must be an active participant, and the amount must exceed the current highest valid bid.',
                security: [{ bearerAuth: [] }],
                parameters: [
                    {
                        name: 'roomId',
                        in: 'path',
                        required: true,
                        description: 'UUID of the auction room',
                        schema: { type: 'string', format: 'uuid' },
                    },
                ],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/PlaceBidRequest' },
                            example: { amount: '250.00', source: 'typed' },
                        },
                    },
                },
                responses: {
                    '201': {
                        description: 'Bid placed successfully',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        bid: { $ref: '#/components/schemas/Bid' },
                                    },
                                    required: ['bid'],
                                },
                            },
                        },
                    },
                    '401': unauthorizedResponse,
                    '403': {
                        description: 'Caller is not a participant in this room',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/Error' },
                                example: { error: 'You are not a participant in this room' },
                            },
                        },
                    },
                    '404': {
                        description: 'Room not found',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/Error' },
                                example: { error: 'Room not found' },
                            },
                        },
                    },
                    '422': {
                        description: 'Validation failed, room is not active, or bid amount is too low',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/Error' },
                                examples: {
                                    validation: {
                                        summary: 'Request body validation failed',
                                        value: { error: 'Validation failed' },
                                    },
                                    roomNotActive: {
                                        summary: 'Room is not active',
                                        value: { error: 'Room is not active' },
                                    },
                                    bidTooLow: {
                                        summary: 'Bid amount too low',
                                        value: { error: 'Bid amount must exceed the current highest bid' },
                                    },
                                },
                            },
                        },
                    },
                    '500': internalErrorResponse,
                },
            },
            get: {
                tags: ['Bids'],
                summary: 'List bids in a room',
                security: [{ bearerAuth: [] }],
                parameters: [
                    {
                        name: 'roomId',
                        in: 'path',
                        required: true,
                        description: 'UUID of the auction room',
                        schema: { type: 'string', format: 'uuid' },
                    },
                ],
                responses: {
                    '200': {
                        description: 'List of bids',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        bids: {
                                            type: 'array',
                                            items: { $ref: '#/components/schemas/Bid' },
                                        },
                                    },
                                    required: ['bids'],
                                },
                            },
                        },
                    },
                    '401': unauthorizedResponse,
                    '500': internalErrorResponse,
                },
            },
        },
    },
}
