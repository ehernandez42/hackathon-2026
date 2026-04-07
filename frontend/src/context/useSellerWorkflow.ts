import { useContext } from 'react'
import { SellerWorkflowContext, type SellerWorkflowContextValue } from './seller-workflow-context'

export function useSellerWorkflow(): SellerWorkflowContextValue {
  const ctx = useContext(SellerWorkflowContext)
  if (!ctx) {
    throw new Error('useSellerWorkflow must be used inside <SellerWorkflowProvider>')
  }
  return ctx
}
