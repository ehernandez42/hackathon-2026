export interface SellerWorkflowAction {
  label: string
  to: string
  variant?: 'primary' | 'secondary'
}

export interface SellerWorkflowStep {
  title: string
  description: string
  to: string
  outcome: string
  checklist: string[]
  actions: SellerWorkflowAction[]
}

export const SELLER_WORKFLOW_STEPS: SellerWorkflowStep[] = [
  {
    title: 'Create Auction',
    description: 'Set up a new auction shell and prepare the event workspace.',
    to: '/seller/auctions/create',
    outcome: 'Stage the auction room before inventory or bidders go live.',
    checklist: [
      'Confirm the event is seller-ready and you are signed in with seller access.',
      'Open the buyer lobby so you can create or review the live room inventory shell.',
      'Verify the room exists and is still in a waiting state before continuing.',
    ],
    actions: [
      { label: 'Open Buyer Lobby', to: '/lobby', variant: 'primary' },
      { label: 'Return to Dashboard', to: '/seller/dashboard', variant: 'secondary' },
      { label: 'Next: Add Card Lot', to: '/seller/lots/add', variant: 'secondary' },
    ],
  },
  {
    title: 'Add Card Lot',
    description: 'Attach collectible card lots and inventory details before going live.',
    to: '/seller/lots/add',
    outcome: 'Prepare the lot list, descriptions, and pricing details for bidding.',
    checklist: [
      'Gather the lot title, card details, condition notes, and any reserve guidance.',
      'Confirm the auction room has been created before attempting to stage inventory.',
      'Review each lot for clean naming so bidders can distinguish items quickly.',
    ],
    actions: [
      { label: 'Review Room List', to: '/lobby', variant: 'primary' },
      { label: 'Back to Create Auction', to: '/seller/auctions/create', variant: 'secondary' },
      { label: 'Next: Start Auction', to: '/seller/auctions/start', variant: 'secondary' },
    ],
  },
  {
    title: 'Start Auction',
    description: 'Open the auction for bidding once the catalog and room are ready.',
    to: '/seller/auctions/start',
    outcome: 'Move the room from waiting to active when bidders and inventory are ready.',
    checklist: [
      'Confirm at least one active room is visible in the buyer lobby.',
      'Verify the first lot and opening bid are ready to announce.',
      'Coordinate with the auctioneer view or live room before starting bidding.',
    ],
    actions: [
      { label: 'Open Live Lobby', to: '/lobby', variant: 'primary' },
      { label: 'Back to Add Card Lot', to: '/seller/lots/add', variant: 'secondary' },
      { label: 'Next: End Auction', to: '/seller/auctions/end', variant: 'secondary' },
    ],
  },
  {
    title: 'End Auction',
    description: 'Close the auction cleanly and finalize the outcome for participants.',
    to: '/seller/auctions/end',
    outcome: 'Shut down bidding, confirm the result, and complete the closeout sequence.',
    checklist: [
      'Make sure the active lot is fully resolved and no final bid disputes remain.',
      'Confirm the winning bidder and final amount before closing the room.',
      'Return to the room list after closeout to make sure the auction is no longer active.',
    ],
    actions: [
      { label: 'Check Active Rooms', to: '/lobby', variant: 'primary' },
      { label: 'Back to Start Auction', to: '/seller/auctions/start', variant: 'secondary' },
      { label: 'Next: Auction Logs', to: '/seller/logs', variant: 'secondary' },
    ],
  },
  {
    title: 'Auction Logs',
    description: 'Review the event timeline, status changes, and seller-side activity.',
    to: '/seller/logs',
    outcome: 'Inspect the event after closeout and confirm the workflow completed cleanly.',
    checklist: [
      'Review the closed room list and verify the auction moved out of active state.',
      'Cross-check the final event flow against what was announced during the sale.',
      'Use the dashboard to start the next auction cycle when ready.',
    ],
    actions: [
      { label: 'Review Closed Rooms', to: '/lobby', variant: 'primary' },
      { label: 'Back to End Auction', to: '/seller/auctions/end', variant: 'secondary' },
      { label: 'Seller Dashboard', to: '/seller/dashboard', variant: 'secondary' },
    ],
  },
]
