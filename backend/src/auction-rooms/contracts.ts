import type { CardLot, Room, UserRole } from '../db/types'

export type SellerWorkflowStep = 'create_room' | 'add_lots' | 'activate_room' | 'close_room' | 'view_logs'

export interface SellerOperationResponse<T extends Record<string, unknown>> {
    message: string
    next_step: SellerWorkflowStep
    room: Room
    data: T
}

export function buildSellerOperationResponse<T extends Record<string, unknown>>(params: {
    message: string
    nextStep: SellerWorkflowStep
    room: Room
    data: T
}): SellerOperationResponse<T> {
    return {
        message: params.message,
        next_step: params.nextStep,
        room: params.room,
        data: params.data,
    }
}

export function isSellerCapable(userRoles: readonly UserRole[]): boolean {
    return userRoles.includes('seller') || userRoles.includes('admin')
}

export function chooseNextStep(room: Room, lots: readonly CardLot[]): SellerWorkflowStep {
    if (room.status === 'closed') {
        return 'view_logs'
    }

    if (room.status === 'active') {
        return 'close_room'
    }

    return lots.length > 0 ? 'activate_room' : 'add_lots'
}
