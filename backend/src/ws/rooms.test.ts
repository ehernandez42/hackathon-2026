import test from 'node:test'
import assert from 'node:assert/strict'
import {
    listRoomParticipants,
    subscribeToRoom,
    unsubscribeFromRoom,
    unsubscribeSocket,
} from './rooms'

function makeSocket() {
    return {
        readyState: 1,
        OPEN: 1,
        send: () => {},
    }
}

test('subscribeToRoom only marks the first socket for a user as a join event', () => {
    const roomId = 'room-a'
    const socketOne = makeSocket()
    const socketTwo = makeSocket()

    const first = subscribeToRoom(roomId, socketOne as never, { userId: 'alice', username: 'Alice' })
    const second = subscribeToRoom(roomId, socketTwo as never, { userId: 'alice', username: 'Alice' })

    assert.equal(first.joinedUser, true)
    assert.equal(second.joinedUser, false)
    assert.deepEqual(listRoomParticipants(roomId), [{ userId: 'alice', username: 'Alice' }])

    unsubscribeSocket(socketOne as never)
    unsubscribeSocket(socketTwo as never)
})

test('unsubscribeFromRoom only marks participant_left when the final socket leaves', () => {
    const roomId = 'room-b'
    const socketOne = makeSocket()
    const socketTwo = makeSocket()

    subscribeToRoom(roomId, socketOne as never, { userId: 'alice', username: 'Alice' })
    subscribeToRoom(roomId, socketTwo as never, { userId: 'alice', username: 'Alice' })

    const firstLeave = unsubscribeFromRoom(roomId, socketOne as never)
    const secondLeave = unsubscribeFromRoom(roomId, socketTwo as never)

    assert.equal(firstLeave.removedLastSocketForUser, false)
    assert.equal(secondLeave.removedLastSocketForUser, true)
    assert.deepEqual(secondLeave.participant, { userId: 'alice', username: 'Alice' })
})
