import type { OpenAPIV3 } from 'openapi-types'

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
        role: {
            type: 'string',
            enum: ['user', 'auctioneer', 'admin'],
        },
        created_at: {
            type: 'string',
            format: 'date-time',
        },
    },
    required: ['id', 'email', 'name', 'role', 'created_at'],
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
        role: {
            type: 'string',
            enum: ['user', 'auctioneer'],
            description: 'Account role. Admin accounts cannot be self-registered.',
        },
        password: {
            type: 'string',
            minLength: 8,
            format: 'password',
        },
    },
    required: ['name', 'email', 'role', 'password'],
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
            description: 'ID of the bid that won the auction — must belong to this room',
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
        title: 'Auth API',
        version: '1.0.0',
        description:
            'Authentication and authorization endpoints. ' +
            'Access tokens expire after 15 minutes; refresh tokens expire after 7 days. ' +
            'The refresh token is delivered and read exclusively via an HttpOnly cookie.',
    },
    servers: [
        {
            url: 'http://localhost:3000',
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
            JoinRoomRequest: JoinRoomRequestBody,
            PlaceBidRequest: PlaceBidRequestBody,
            CloseRoomRequest: CloseRoomRequestBody,
        },
    },
    paths: {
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
                                role: 'user',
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
                                        role: 'user',
                                        created_at: '2026-03-01T12:00:00.000Z',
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
                summary: 'Get the currently authenticated user',
                description:
                    'Returns the profile of the user identified by the access token. ' +
                    'Requires a valid Bearer token in the Authorization header.',
                security: [{ bearerAuth: [] }],
                responses: {
                    '200': {
                        description: 'Authenticated user profile',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        user: { $ref: '#/components/schemas/User' },
                                    },
                                    required: ['user'],
                                },
                                example: {
                                    user: {
                                        id: '018e1234-5678-7abc-def0-0123456789ab',
                                        email: 'jane@example.com',
                                        name: 'Jane Smith',
                                        role: 'user',
                                        created_at: '2026-03-01T12:00:00.000Z',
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

        '/rooms': {
            post: {
                tags: ['Rooms'],
                summary: 'Create a new auction room',
                description: 'Creates a new room in `waiting` status. Requires the `auctioneer` or `admin` role.',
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
                                example: {
                                    room: {
                                        id: '018e1234-5678-7abc-def0-0123456789ab',
                                        status: 'waiting',
                                        first_bid_at: null,
                                        created_at: '2026-03-28T10:00:00.000Z',
                                        closed_at: null,
                                        winner_participant_id: null,
                                        winning_bid_id: null,
                                    },
                                },
                            },
                        },
                    },
                    '401': unauthorizedResponse,
                    '403': {
                        description: 'Forbidden — caller does not have the auctioneer or admin role',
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
                summary: 'Get a single auction room',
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
                        description: 'Room found',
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
                description:
                    'Transitions a room from `waiting` to `active`. ' +
                    'Requires the `auctioneer` or `admin` role. ' +
                    'Returns 404 if the room does not exist or is not in `waiting` status.',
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
                                example: {
                                    room: {
                                        id: '018e1234-5678-7abc-def0-0123456789ab',
                                        status: 'active',
                                        first_bid_at: null,
                                        created_at: '2026-03-28T10:00:00.000Z',
                                        closed_at: null,
                                        winner_participant_id: null,
                                        winning_bid_id: null,
                                    },
                                },
                            },
                        },
                    },
                    '401': unauthorizedResponse,
                    '403': {
                        description: 'Forbidden — caller does not have the auctioneer or admin role',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/Error' },
                                example: { error: 'Forbidden' },
                            },
                        },
                    },
                    '404': {
                        description: 'Room not found or not in waiting status',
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
                summary: 'Close an active room',
                description:
                    'Transitions a room to `closed` status and records the winning bid and winner. ' +
                    'Requires the `auctioneer` or `admin` role. ' +
                    'The `winning_bid_id` must belong to the specified room.',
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
                        description: 'Room closed successfully',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        room: { $ref: '#/components/schemas/Room' },
                                    },
                                    required: ['room'],
                                },
                                example: {
                                    room: {
                                        id: '018e1234-5678-7abc-def0-0123456789ab',
                                        status: 'closed',
                                        first_bid_at: '2026-03-28T10:05:00.000Z',
                                        created_at: '2026-03-28T10:00:00.000Z',
                                        closed_at: '2026-03-28T11:00:00.000Z',
                                        winner_participant_id: '018e5555-6666-7777-8888-0123456789ab',
                                        winning_bid_id: '018e9999-aaaa-7bbb-cccc-0123456789ab',
                                    },
                                },
                            },
                        },
                    },
                    '401': unauthorizedResponse,
                    '403': {
                        description: 'Forbidden — caller does not have the auctioneer or admin role',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/Error' },
                                example: { error: 'Forbidden' },
                            },
                        },
                    },
                    '404': {
                        description: 'Room not found or the winning bid does not belong to this room',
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
                description:
                    'Registers the authenticated user as a participant in the room with the given screen name. ' +
                    'A paddle number is auto-assigned. Returns 409 if the user has already joined.',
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
                            example: { screen_name: 'Bidder42' },
                        },
                    },
                },
                responses: {
                    '201': {
                        description: 'Joined the room successfully',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        participant: { $ref: '#/components/schemas/Participant' },
                                    },
                                    required: ['participant'],
                                },
                                example: {
                                    participant: {
                                        id: '018e5555-6666-7777-8888-0123456789ab',
                                        room_id: '018e1234-5678-7abc-def0-0123456789ab',
                                        user_id: '018e0000-1111-2222-3333-0123456789ab',
                                        screen_name: 'Bidder42',
                                        paddle_number: 1,
                                        joined_at: '2026-03-28T10:02:00.000Z',
                                        is_active: true,
                                    },
                                },
                            },
                        },
                    },
                    '401': unauthorizedResponse,
                    '409': {
                        description: 'The authenticated user has already joined this room',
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
                description: 'Returns all participants whose `is_active` flag is true.',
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
                description:
                    'Sets the caller\'s participant record to `is_active: false`. ' +
                    'Idempotent — succeeds even if the user was never in the room.',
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
                        description: 'Left the room',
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
                    'Places a bid on behalf of the authenticated user. ' +
                    'The room must be `active`, the caller must be an active participant, ' +
                    'and the bid amount must exceed the current highest valid bid.',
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
                                example: {
                                    bid: {
                                        id: '018e9999-aaaa-7bbb-cccc-0123456789ab',
                                        room_id: '018e1234-5678-7abc-def0-0123456789ab',
                                        participant_id: '018e5555-6666-7777-8888-0123456789ab',
                                        amount: '250.00',
                                        source: 'typed',
                                        created_at: '2026-03-28T10:10:00.000Z',
                                        is_valid: true,
                                    },
                                },
                            },
                        },
                    },
                    '401': unauthorizedResponse,
                    '403': {
                        description: 'Caller is not an active participant in this room',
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
                        description: 'Room is not active, or bid amount does not exceed the current highest bid, or request body failed schema validation',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/Error' },
                                examples: {
                                    roomNotActive: {
                                        summary: 'Room is not active',
                                        value: { error: 'Room is not active' },
                                    },
                                    bidTooLow: {
                                        summary: 'Bid too low',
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
                description: 'Returns all bids for the room ordered by `created_at` descending (most recent first).',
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
    },
}
