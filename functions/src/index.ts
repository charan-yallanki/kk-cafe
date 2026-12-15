import { initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { FieldValue, getFirestore } from 'firebase-admin/firestore'
import { onRequest } from 'firebase-functions/v2/https'
import express from 'express'
import cors from 'cors'
import crypto from 'crypto'

initializeApp()
const db = getFirestore()
const app = express()
app.use(cors({ origin: true }))
app.use(express.json({ limit: '1mb' }))

async function authenticate(req: express.Request) {
  const header = req.headers.authorization
  if (!header?.startsWith('Bearer ')) throw Object.assign(new Error('Unauthorized'), { status: 401 })
  return getAuth().verifyIdToken(header.slice(7))
}

async function requireRole(req: express.Request, role: 'admin' | 'kitchen') {
  const user = await authenticate(req)
  if (user.role !== role) throw Object.assign(new Error('Forbidden'), { status: 403 })
  return user
}

app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'KK CAFÉ API' }))

app.post('/api/orders', async (req, res) => {
  try {
    const user = await authenticate(req)
    const { items, slotId, service, paymentMethod, instructions, idempotencyKey } = req.body
    if (!Array.isArray(items) || items.length === 0) return res.status(400).json({ error: 'Cart is empty' })
    if (!['Dine-in', 'Takeaway'].includes(service)) return res.status(400).json({ error: 'Invalid service' })
    if (!['Cash', 'Online'].includes(paymentMethod)) return res.status(400).json({ error: 'Invalid payment method' })
    if (typeof idempotencyKey !== 'string' || idempotencyKey.length < 8) return res.status(400).json({ error: 'Idempotency key required' })

    const existing = await db.collection('orders').where('idempotencyKey', '==', idempotencyKey).limit(1).get()
    if (!existing.empty) return res.json({ orderId: existing.docs[0].id, duplicate: true })

    const result = await db.runTransaction(async transaction => {
      const slotRef = db.collection('timeSlots').doc(slotId)
      const slot = await transaction.get(slotRef)
      if (!slot.exists) throw Object.assign(new Error('Slot not found'), { status: 400 })
      const slotData = slot.data()!
      if (!slotData.open) throw Object.assign(new Error('Slot is closed'), { status: 409 })

      const itemRefs = items.map((item: { id: string }) => db.collection('foodItems').doc(item.id))
      const itemSnapshots = await Promise.all(itemRefs.map(ref => transaction.get(ref)))
      let subtotal = 0
      const snapshots: Array<{ id: string; name: string; quantity: number; price: number }> = []
      for (let i = 0; i < items.length; i++) {
        const input = items[i]
        const snap = itemSnapshots[i]
        if (!snap.exists) throw Object.assign(new Error(`Invalid item: ${input.id}`), { status: 400 })
        const menuItem = snap.data()!
        if (!menuItem.available) throw Object.assign(new Error(`${menuItem.name} is unavailable`), { status: 409 })
        const quantity = Number(input.quantity)
        if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) throw Object.assign(new Error('Invalid quantity'), { status: 400 })
        subtotal += menuItem.price * quantity
        snapshots.push({ id: snap.id, name: menuItem.name, quantity, price: menuItem.price })
      }

      const capacityField = service === 'Dine-in' ? 'dineInCapacity' : 'takeawayCapacity'
      const bookedField = service === 'Dine-in' ? 'dineInBooked' : 'takeawayBooked'
      const capacity = Number(slotData[capacityField] ?? 0)
      const booked = Number(slotData[bookedField] ?? 0)
      if (booked >= capacity) throw Object.assign(new Error('Slot is full'), { status: 409 })

      const orderRef = db.collection('orders').doc()
      transaction.set(orderRef, {
        uid: user.uid,
        idempotencyKey,
        items: snapshots,
        slotId,
        slotLabel: slotData.label,
        service,
        instructions: typeof instructions === 'string' ? instructions.slice(0, 500) : '',
        subtotal,
        total: subtotal,
        paymentMethod,
        paymentStatus: paymentMethod === 'Cash' ? 'PENDING' : 'AWAITING',
        status: 'PLACED',
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp()
      })
      transaction.update(slotRef, { [bookedField]: booked + 1 })
      return orderRef.id
    })
    res.status(201).json({ orderId: result })
  } catch (error: any) {
    res.status(error.status || 500).json({ error: error.status ? error.message : 'Could not place order' })
  }
})

app.patch('/api/orders/:orderId/status', async (req, res) => {
  try {
    await requireRole(req, 'kitchen')
    const allowed = ['ACCEPTED', 'PREPARING', 'READY', 'COMPLETED', 'REJECTED', 'CANCELLED']
    if (!allowed.includes(req.body.status)) return res.status(400).json({ error: 'Invalid status' })
    await db.collection('orders').doc(req.params.orderId).update({
      status: req.body.status,
      updatedAt: FieldValue.serverTimestamp()
    })
    res.json({ ok: true })
  } catch (error: any) {
    res.status(error.status || 500).json({ error: error.message })
  }
})

app.post('/api/orders/:orderId/cancel', async (req, res) => {
  try {
    const user = await authenticate(req)
    await db.runTransaction(async transaction => {
      const orderRef = db.collection('orders').doc(req.params.orderId)
      const order = await transaction.get(orderRef)
      if (!order.exists) throw Object.assign(new Error('Order not found'), { status: 404 })
      const data = order.data()!
      if (data.uid !== user.uid && user.role !== 'admin') throw Object.assign(new Error('Forbidden'), { status: 403 })
      if (['COMPLETED', 'CANCELLED', 'REJECTED'].includes(data.status)) throw Object.assign(new Error('Order cannot be cancelled'), { status: 409 })
      const slotRef = db.collection('timeSlots').doc(data.slotId)
      const slot = await transaction.get(slotRef)
      if (slot.exists) {
        const field = data.service === 'Dine-in' ? 'dineInBooked' : 'takeawayBooked'
        const booked = Number(slot.data()?.[field] ?? 0)
        transaction.update(slotRef, { [field]: Math.max(0, booked - 1) })
      }
      transaction.update(orderRef, { status: 'CANCELLED', updatedAt: FieldValue.serverTimestamp() })
    })
    res.json({ ok: true })
  } catch (error: any) {
    res.status(error.status || 500).json({ error: error.message })
  }
})

app.post('/api/razorpay/signature', async (req, res) => {
  try {
    await authenticate(req)
    const secret = process.env.RAZORPAY_KEY_SECRET
    if (!secret) return res.status(503).json({ error: 'Razorpay is not configured' })
    const expected = crypto.createHmac('sha256', secret).update(`${req.body.razorpay_order_id}|${req.body.razorpay_payment_id}`).digest('hex')
    if (expected !== req.body.razorpay_signature) return res.status(400).json({ error: 'Invalid signature' })
    await db.collection('orders').doc(req.body.orderId).update({
      paymentStatus: 'PAID',
      paymentProviderId: req.body.razorpay_payment_id,
      updatedAt: FieldValue.serverTimestamp()
    })
    res.json({ ok: true })
  } catch (error: any) {
    res.status(error.status || 500).json({ error: error.message })
  }
})

app.use((error: any, _req: express.Request, res: express.Response, _next: express.NextFunction) =>
  res.status(error.status || 500).json({ error: error.message || 'Internal server error' })
)

export const api = onRequest({ region: 'asia-south1', secrets: ['RAZORPAY_KEY_SECRET', 'RAZORPAY_WEBHOOK_SECRET'] }, app)
