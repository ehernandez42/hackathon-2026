const API_PREFIX = '/api'

export const apiPaths = {
  auth: {
    login: () => `${API_PREFIX}/auth/login`,
    register: () => `${API_PREFIX}/auth/register`,
    refresh: () => `${API_PREFIX}/auth/refresh`,
    me: () => `${API_PREFIX}/auth/me`,
    logout: () => `${API_PREFIX}/auth/logout`,
  },
  rooms: {
    list: () => `${API_PREFIX}/rooms`,
    mine: () => `${API_PREFIX}/rooms?mine=true`,
    detail: (roomId: string) => `${API_PREFIX}/rooms/${roomId}`,
    participants: (roomId: string) => `${API_PREFIX}/rooms/${roomId}/participants`,
    leave: (roomId: string) => `${API_PREFIX}/rooms/${roomId}/participants/me`,
    bids: (roomId: string) => `${API_PREFIX}/rooms/${roomId}/bids`,
    transcript: (roomId: string) => `${API_PREFIX}/rooms/${roomId}/transcript`,
    logs: (roomId: string) => `${API_PREFIX}/rooms/${roomId}/logs`,
    activate: (roomId: string) => `${API_PREFIX}/rooms/${roomId}/activate`,
    close: (roomId: string) => `${API_PREFIX}/rooms/${roomId}/close`,
    lots: (roomId: string) => `${API_PREFIX}/rooms/${roomId}/lots`,
  },
  sellerApplications: {
    list: () => `${API_PREFIX}/seller-applications`,
    mine: () => `${API_PREFIX}/seller-applications/me`,
    detail: (id: string) => `${API_PREFIX}/seller-applications/${id}`,
    approve: (id: string) => `${API_PREFIX}/seller-applications/${id}/approve`,
    reject: (id: string) => `${API_PREFIX}/seller-applications/${id}/reject`,
  },
}
