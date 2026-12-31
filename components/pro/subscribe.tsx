'use client'
import { paySubscription } from '@/app/pro-actions'
import { PayWith, type MethodList } from '../order-actions'

export const Subscribe = ({ methods }: { methods: MethodList }) => <PayWith methods={methods} pay={paySubscription} />
