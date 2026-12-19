import { useEffect, useMemo, useState } from 'react'
import { Link, Route, Routes, useNavigate } from 'react-router-dom'
import { Bell, ChevronRight, Clock3, Minus, Plus, Search, ShoppingBag, Store, Trash2, UserRound } from 'lucide-react'
import { categories, menu, saveMenuImage, getMenuImageOverrides, type MenuItem } from './menu'
import { collection, addDoc, doc, updateDoc, onSnapshot } from 'firebase/firestore'
import { db } from './firebase'

type CartLine = MenuItem & { quantity: number }

type OrderStatus = 'New' | 'Preparing' | 'Ready' | 'Completed'
type CafeOrder = {
  id: string
  firestoreId?: string
  items: { name: string; quantity: number; price: number }[]
  service: 'Takeaway' | 'Dine-in'
  slot: string
  instructions: string
  status: OrderStatus
  total: number
  createdAt: string
}

const ordersKey = 'kk-cafe-orders'
const ordersChannelName = 'kk-cafe-orders'

function getOrders(): CafeOrder[] {
  try {
    return JSON.parse(localStorage.getItem(ordersKey) || '[]') as CafeOrder[]
  } catch {
    return []
  }
}

function saveOrders(orders: CafeOrder[]) {
  localStorage.setItem(ordersKey, JSON.stringify(orders))
  window.dispatchEvent(new Event('kk-cafe-orders-updated'))
  try {
    const channel = new BroadcastChannel(ordersChannelName)
    channel.postMessage(orders)
    channel.close()
  } catch {
    // BroadcastChannel is optional; other refresh paths still keep tabs in sync.
  }
}

function useOrders() {
  const [orders, setOrders] = useState<CafeOrder[]>(getOrders)

  useEffect(() => {
    const unsubscribe = onSnapshot(collection(db, 'orders'), snapshot => {
      const sharedOrders = snapshot.docs.map(document => ({
        ...document.data(),
        firestoreId: document.id
      })) as CafeOrder[]
      sharedOrders.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      setOrders(sharedOrders)
      localStorage.setItem(ordersKey, JSON.stringify(sharedOrders))
    }, () => setOrders(getOrders()))

    let channel: BroadcastChannel | undefined
    const refresh = () => setOrders(getOrders())
    const refreshOnStorage = (event: StorageEvent) => {
      if (event.key === ordersKey || event.key === null) refresh()
    }
    window.addEventListener('storage', refreshOnStorage)
    window.addEventListener('kk-cafe-orders-updated', refresh)
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    try {
      channel = new BroadcastChannel(ordersChannelName)
      channel.addEventListener('message', refresh)
    } catch {
      // Polling below provides a fallback when BroadcastChannel is unavailable.
    }
    const interval = window.setInterval(refresh, 1000)
    return () => {
      unsubscribe()
      window.removeEventListener('storage', refreshOnStorage)
      window.removeEventListener('kk-cafe-orders-updated', refresh)
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
      channel?.close()
      window.clearInterval(interval)
    }
  }, [])

  return [orders, setOrders] as const
}

const formatPrice = (value: number) => `₹${value}`

function Logo() {
  return (
    <Link to="/" className="brand" aria-label="KK Café home">
      <span className="brand-mark">KK</span>
      <span><strong>CAFÉ</strong><small>ORDER SMART</small></span>
    </Link>
  )
}

function Header({ cartCount }: { cartCount: number }) {
  return (
    <header className="header">
      <Logo />
      <nav>
        <Link to="/">Menu</Link>
        <Link to="/orders">My Orders</Link>
        <Link to="/kitchen">Kitchen</Link>
        <Link to="/admin">Admin</Link>
      </nav>
      <div className="header-actions">
        <button className="icon-button" aria-label="Notifications"><Bell size={20} /></button>
        <Link className="icon-button" to="/profile" aria-label="Profile"><UserRound size={20} /></Link>
        <Link className="cart-button" to="/cart"><ShoppingBag size={20} /><span>{cartCount}</span></Link>
      </div>
    </header>
  )
}

function StudentHome({ cart, add, update }: { cart: CartLine[]; add: (item: MenuItem) => void; update: (id: string, change: number) => void }) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')
  const navigate = useNavigate()
  const filtered = useMemo(() => menu.filter(item =>
    (category === 'All' || item.category === category) &&
    item.name.toLowerCase().includes(query.toLowerCase())
  ), [query, category])

  return (
    <main>
      <div className="spark-banner">Spark deployment · Cash payment available · Cloud Functions and Razorpay require Blaze billing</div>
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">YOUR COLLEGE CANTEEN, NOW SMARTER</p>
          <h1>Order Smart.<br /><span>Skip the Queue.</span></h1>
          <p>Pre-order your favourites and collect them during your break.</p>
          <div className="search"><Search size={20} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search for dosa, maggi, juice..." /></div>
        </div>
        <div className="hero-art">
          <div className="hero-badge"><strong>45 min</strong><span>saved this<br />lunch break</span></div>
          <div className="plate"><span>KK</span></div>
        </div>
      </section>

      <section className="category-strip">
        {['All', ...categories].map(name => (
          <button key={name} className={category === name ? 'active' : ''} onClick={() => setCategory(name)}>
            <span>{name === 'All' ? '🍽️' : name.slice(0, 1)}</span>{name}
          </button>
        ))}
      </section>

      <section className="content-section">
        <div className="section-heading"><div><p>TODAY'S MENU</p><h2>{category === 'All' ? 'Popular right now' : category}</h2></div><button onClick={() => setCategory('All')}>View all <ChevronRight size={18} /></button></div>
        <div className="food-grid">
          {filtered.map(item => {
            const line = cart.find(line => line.id === item.id)
            return (
              <article className="food-card" key={item.id}>
                <div className="food-image" style={{ backgroundImage: `url(${item.image})` }}>
                  <span className="availability">{item.available ? 'Available' : 'Sold out'}</span>
                </div>
                <div className="food-info"><p className="category">{item.category}</p><h3>{item.name}</h3><p className="description">{item.description}</p>
                  <div className="food-footer"><strong>{formatPrice(item.price)}</strong>
                    {line ? <div className="quantity">
                      <button onClick={() => update(item.id, -1)}><Minus size={16} /></button><span>{line.quantity}</span><button onClick={() => update(item.id, 1)}><Plus size={16} /></button>
                    </div> : <button className="add-button" onClick={() => add(item)}>Add <Plus size={17} /></button>}
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      </section>
      {cart.length > 0 && <button className="floating-cart" onClick={() => navigate('/cart')}><span>{cart.reduce((n, i) => n + i.quantity, 0)} items</span><strong>View Cart <span>{formatPrice(cart.reduce((n, i) => n + i.price * i.quantity, 0))}</span></strong></button>}
    </main>
  )
}

function Cart({ cart, update, remove, clear }: { cart: CartLine[]; update: (id: string, change: number) => void; remove: (id: string) => void; clear: () => void }) {
  const [service, setService] = useState<'Takeaway' | 'Dine-in'>('Takeaway')
  const [slot, setSlot] = useState('12:20 PM – 12:30 PM')
  const [payment] = useState<'Cash'>('Cash')
  const [placed, setPlaced] = useState(false)
  const [placedOrderId, setPlacedOrderId] = useState('')
  const [instructions, setInstructions] = useState('')
  const navigate = useNavigate()
  const subtotal = cart.reduce((n, i) => n + i.price * i.quantity, 0)
  const placeOrder = () => {
    if (!cart.length) return
    const id = `KKC-${String(Date.now()).slice(-6)}`
    const order: CafeOrder = {
      id,
      items: cart.map(item => ({ name: item.name, quantity: item.quantity, price: item.price })),
      service,
      slot,
      instructions,
      status: 'New',
      total: subtotal,
      createdAt: new Date().toISOString()
    }
    saveOrders([order, ...getOrders()])
    void addDoc(collection(db, 'orders'), order).catch(() => undefined)
    setPlacedOrderId(id)
    clear()
    setPlaced(true)
  }
  if (placed) return (
    <main className="checkout-page">
      <section className="success-card"><div className="success-icon">✓</div><p>ORDER CONFIRMED</p><h1>Thanks! Your order is placed.</h1><h2>{placedOrderId}</h2><div className="order-details"><span><Clock3 /> {slot}</span><span><Store /> {service}</span></div><button className="primary" onClick={() => navigate('/orders')}>Track my order</button></section>
    </main>
  )
  return (
    <main className="checkout-page">
      <section className="cart-panel">
        <div className="section-heading"><div><p>YOUR SELECTION</p><h2>Cart</h2></div></div>
        {cart.length === 0 ? <div className="empty-state"><ShoppingBag /><h3>Your cart is empty</h3><Link className="primary" to="/">Browse menu</Link></div> :
          cart.map(item => <div className="cart-line" key={item.id}><img src={item.image} alt="" /><div><h3>{item.name}</h3><p>{formatPrice(item.price)}</p></div><div className="quantity"><button onClick={() => update(item.id, -1)}><Minus size={15} /></button><span>{item.quantity}</span><button onClick={() => update(item.id, 1)}><Plus size={15} /></button></div><strong>{formatPrice(item.price * item.quantity)}</strong><button className="remove" onClick={() => remove(item.id)}><Trash2 size={17} /></button></div>)}
      </section>
      {cart.length > 0 && <aside className="summary-panel">
        <h2>Complete order</h2>
        <label>Collection option</label><div className="choice-grid">{(['Takeaway', 'Dine-in'] as const).map(value => <button key={value} className={service === value ? 'selected' : ''} onClick={() => setService(value)}>{value}</button>)}</div>
        <label>Available time slot</label><select value={slot} onChange={e => setSlot(e.target.value)}><option>12:00 PM – 12:10 PM</option><option>12:10 PM – 12:20 PM</option><option>12:20 PM – 12:30 PM</option><option>12:30 PM – 12:40 PM</option><option>12:40 PM – 12:50 PM</option><option>12:50 PM – 1:00 PM</option></select>
        <label>Payment</label><div className="choice-grid"><button className="selected">Cash</button><button disabled title="Requires Blaze billing">Online unavailable</button></div>
        <textarea value={instructions} onChange={event => setInstructions(event.target.value)} placeholder="Special instructions (optional)" />
        <div className="bill"><div><span>Subtotal</span><strong>{formatPrice(subtotal)}</strong></div><div><span>Taxes & charges</span><strong>₹0</strong></div><div className="total"><span>Total</span><strong>{formatPrice(subtotal)}</strong></div></div>
        <button className="place-order" onClick={placeOrder}>Place order · {formatPrice(subtotal)}</button>
      </aside>}
    </main>
  )
}

function Orders() {
  const [orders] = useOrders()
  return <main className="simple-page">
    <div className="page-heading"><p>STUDENT DASHBOARD</p><h1>My orders</h1></div>
    {orders.length === 0 ? <div className="empty-state"><ShoppingBag /><h3>No orders yet</h3><Link className="primary" to="/">Browse menu</Link></div> :
      orders.map(order => {
        const statusIndex = order.status === 'New' ? 0 : order.status === 'Preparing' ? 2 : order.status === 'Ready' ? 3 : 4
        return <div className="order-card" key={order.id}>
          <div><span className="status">{order.status === 'New' ? 'NEW · PLACED' : order.status.toUpperCase()}</span><h2>{order.id}</h2><p>{order.items.map(item => `${item.name} × ${item.quantity}`).join(' · ')}</p></div>
          <div className="timeline">
            <span className={statusIndex >= 0 ? 'done' : ''}>Placed</span>
            <span className={statusIndex >= 1 ? 'done' : ''}>Accepted</span>
            <span className={statusIndex >= 2 ? 'done' : statusIndex === 2 ? 'current' : ''}>Preparing</span>
            <span className={statusIndex >= 3 ? 'done' : statusIndex === 3 ? 'current' : ''}>Ready</span>
          </div>
        </div>
      })}
  </main>
}

function Dashboard({ role }: { role: 'admin' | 'kitchen' }) {
  const kitchen = role === 'kitchen'
  const [filter, setFilter] = useState(kitchen ? 'New' : 'All')
  const [activeView, setActiveView] = useState(kitchen ? 'Orders' : 'Overview')
  const [photoOverrides, setPhotoOverrides] = useState<Record<string, string>>(getMenuImageOverrides())
  const [orders] = useOrders()
  const filters = kitchen ? ['New', 'Preparing', 'Ready', 'Completed'] : ['All', 'Pending', 'Accepted', 'Ready', 'Completed']
  const navigationItems = kitchen
    ? ['Orders', 'Menu', 'Notifications']
    : ['Overview', 'Orders', 'Students', 'Menu', 'Time Slots', 'Reports']

  const updateMenuPhoto = (item: MenuItem, file: File | undefined) => {
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result !== 'string') return
      saveMenuImage(item.id, reader.result)
      setPhotoOverrides(current => ({ ...current, [item.id]: reader.result as string }))
    }
    reader.readAsDataURL(file)
  }

  const updateOrderStatus = (orderId: string, status: OrderStatus) => {
    const order = getOrders().find(item => item.id === orderId)
    if (order?.firestoreId) {
      void updateDoc(doc(db, 'orders', order.firestoreId), { status }).catch(() => undefined)
    }
    saveOrders(getOrders().map(order => order.id === orderId ? { ...order, status } : order))
  }

  const visibleOrders = kitchen
    ? orders.filter(order => filter === 'New'
      ? order.status === 'New'
      : order.status === (filter === 'Preparing' ? 'Preparing' : filter === 'Ready' ? 'Ready' : 'Completed'))
    : orders.filter(order => {
      if (filter === 'All') return true
      const status = filter === 'Pending' ? 'New' : filter === 'Accepted' ? 'Preparing' : filter
      return order.status === status
    })

  return <main className={kitchen ? 'dashboard kitchen' : 'dashboard'}>
    <aside className="side-nav"><Logo /><nav>{navigationItems.map((item) => <button key={item} className={item === activeView ? 'active' : ''} onClick={() => setActiveView(item)}>{item}</button>)}</nav></aside>
    <section className="dashboard-main"><div className="dashboard-heading"><div><p>{kitchen ? 'KITCHEN DISPLAY' : 'ADMIN DASHBOARD'}</p><h1>{kitchen ? 'Incoming orders' : 'Good morning'}</h1></div><span className="live-dot">LIVE</span></div>
      {!kitchen && activeView !== 'Menu' && <div className="stats"><div><span>Total orders today</span><strong>148</strong><small>+12% this week</small></div><div><span>Today's revenue</span><strong>₹18,460</strong><small>64 online · 84 cash</small></div><div><span>Pending orders</span><strong>12</strong><small>Needs attention</small></div><div><span>Registered students</span><strong>1,824</strong><small>Active accounts</small></div></div>}
      {!kitchen && activeView === 'Menu' && <section className="admin-menu">
        <div className="section-heading"><div><p>MENU PHOTOS</p><h2>Add or replace item photos</h2></div></div>
        <div className="admin-menu-grid">
          {menu.map(item => <article className="admin-menu-card" key={item.id}>
            <img src={photoOverrides[item.id] || item.image} alt={item.name} />
            <div><p className="category">{item.category}</p><h3>{item.name}</h3><strong>{formatPrice(item.price)}</strong></div>
            <label className="photo-upload" htmlFor={`photo-${item.id}`}>Take / upload photo</label>
            <input id={`photo-${item.id}`} type="file" accept="image/*" capture="environment" onChange={event => updateMenuPhoto(item, event.target.files?.[0])} />
          </article>)}
        </div>
      </section>}
      {(kitchen || activeView !== 'Menu') && <>
      <div className="filters">{filters.map(name => <button key={name} onClick={() => setFilter(name)} className={filter === name ? 'active' : ''}>{name}</button>)}</div>
      <div className={kitchen ? 'kitchen-grid' : 'admin-orders'}>
        {visibleOrders.length === 0 ? <div className="empty-state"><ShoppingBag /><h3>No orders in this view</h3></div> :
          visibleOrders.map(order => <article className="ticket" key={order.id}>
            <div className="ticket-head"><div><p>{order.service.toUpperCase()}</p><h2>{order.id}</h2></div><span>{order.slot}</span></div>
            <div className="ticket-items">{order.items.map(item => <div key={item.name}><strong>{item.name}</strong><span>× {item.quantity}</span></div>)}</div>
            {order.instructions && <p className="instruction">“{order.instructions}”</p>}
            <div className="ticket-actions">
              {kitchen ? <>
                {order.status === 'New' && <button onClick={() => updateOrderStatus(order.id, 'Preparing')}>Accept</button>}
                {order.status === 'Preparing' && <button className="ready" onClick={() => updateOrderStatus(order.id, 'Ready')}>Mark ready</button>}
                {order.status === 'Ready' && <button className="ready" onClick={() => updateOrderStatus(order.id, 'Completed')}>Complete</button>}
                {order.status === 'Completed' && <button disabled>Completed</button>}
              </> : <>
                <button disabled>{order.status}</button>
                {order.status === 'New' && <button className="ready" onClick={() => updateOrderStatus(order.id, 'Preparing')}>Accept</button>}
                {order.status === 'Preparing' && <button className="ready" onClick={() => updateOrderStatus(order.id, 'Ready')}>Mark ready</button>}
                {order.status === 'Ready' && <button className="ready" onClick={() => updateOrderStatus(order.id, 'Completed')}>Complete</button>}
              </>}
            </div>
          </article>)}
      </div>
      </>}
    </section>
  </main>
}

function Profile() {
  return <main className="simple-page"><div className="profile-card"><div className="avatar">AS</div><div><p>STUDENT PROFILE</p><h1>Arjun Sharma</h1><h3>Admission no. KKC2024001</h3></div></div></main>
}

export default function App() {
  const [cart, setCart] = useState<CartLine[]>([])
  const add = (item: MenuItem) => setCart(lines => [...lines, { ...item, quantity: 1 }])
  const update = (id: string, change: number) => setCart(lines => lines.map(line => line.id === id ? { ...line, quantity: line.quantity + change } : line).filter(line => line.quantity > 0))
  const remove = (id: string) => setCart(lines => lines.filter(line => line.id !== id))
  const clear = () => setCart([])
  return (
    <Routes>
      <Route path="/" element={<><Header cartCount={cart.reduce((n, i) => n + i.quantity, 0)} /><StudentHome cart={cart} add={add} update={update} /></>} />
      <Route path="/cart" element={<><Header cartCount={cart.reduce((n, i) => n + i.quantity, 0)} /><Cart cart={cart} update={update} remove={remove} clear={clear} /></>} />
      <Route path="/orders" element={<><Header cartCount={cart.reduce((n, i) => n + i.quantity, 0)} /><Orders /></>} />
      <Route path="/profile" element={<><Header cartCount={cart.reduce((n, i) => n + i.quantity, 0)} /><Profile /></>} />
      <Route path="/kitchen" element={<Dashboard role="kitchen" />} />
      <Route path="/admin" element={<Dashboard role="admin" />} />
    </Routes>
  )
}
