export type MenuItem = {
  id: string
  name: string
  category: string
  price: number
  description: string
  image: string
  available: boolean
}

const imageByCategory: Record<string, string> = {
  'Tea / Coffee': 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=800&q=80',
  Breakfast: 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=800&q=80',
  Meals: 'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=800&q=80',
  Maggie: 'https://images.unsplash.com/photo-1612929633738-8fe44f7ec841?auto=format&fit=crop&w=800&q=80',
  'Fried Rice': 'https://images.unsplash.com/photo-1603133872878-684f208fb84b?auto=format&fit=crop&w=800&q=80',
  Noodles: 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=800&q=80',
  Snacks: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=800&q=80',
  Sandwich: 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=800&q=80',
  Rolls: 'https://images.unsplash.com/photo-1626777552726-4a6b54c97e46?auto=format&fit=crop&w=800&q=80',
  Burger: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=800&q=80',
  Juice: 'https://images.unsplash.com/photo-1622597467836-f3285f2131b8?auto=format&fit=crop&w=800&q=80',
  Manchurian: 'https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?auto=format&fit=crop&w=800&q=80',
  'Chilly Items': 'https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=800&q=80',
  'Lemon Items': 'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=800&q=80',
  'Pepper Dry / 65 Items': 'https://images.unsplash.com/photo-1527477396000-e27163b481c2?auto=format&fit=crop&w=800&q=80',
  'Egg Items': 'https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=800&q=80',
  'Chicken Items': 'https://images.unsplash.com/photo-1532550907401-a500c9a57435?auto=format&fit=crop&w=800&q=80'
}

const officialMenu: Record<string, [string, number][]> = {
  'Tea / Coffee': [['Tea',20],['Filter Coffee',20],['Boost',25],['Horlicks',25],['Badam Milk',25]],
  Breakfast: [['Thatte Idli',60],['Parota',60],['Puri Sagu',60],['Chapathi',60],['Dosa',60]],
  Meals: [['Mini Meals',60],['Puliyogare',60],['Lemon Rice',60],['Tomato Rice',60]],
  Maggie: [['Plain Maggi',50],['Veg Maggi',60],['Cheese Maggi',60],['Egg Maggi',65],['Chicken Maggi',90]],
  'Fried Rice': [['Veg Fried Rice',65],['Seezwan Fried Rice',75],['Egg Rice',75],['Seezwan Egg Rice',85],['Double Egg Fried Rice',99],['Mushroom Fried Rice',120],['Paneer Fried Rice',120],['Chicken Fried Rice',120],['Seezwan Chicken Rice',129]],
  Noodles: [['Veg Noodles',65],['Seezwan Noodles',75],['Egg Noodles',75],['Seezwan Egg Noodles',85],['Chicken Noodles',120],['Seezwan Chicken',129]],
  Snacks: [['French Fries',70],['Peri Peri Fries',85]],
  Sandwich: [['Tomato Cucumber',65],['Cheese Corn',70],['Egg Sandwich',75],['Panner Sandwich',120]],
  Rolls: [['Veg Roll',65],['Panner Roll',120],['Egg Roll',70],['Chicken Roll',120]],
  Burger: [['Veg Burger',60],['Cheese Veg Burger',70],['Chicken Burger',90],['Chicken Cheese Burger',99]],
  Juice: [['Lemon Juice',35],['Watermelon',50],['Musambi',50],['Orange',50],['Pineapple',50]],
  Manchurian: [['Gobi Manchurian',120],['Mushroom Manchurian',149],['Babycorn Manchurian',149],['Panner Manchurian',149]],
  'Chilly Items': [['Chilly Gobi',120],['Chilly Mushroom',149],['Chilly Babycorn',149],['Chilly Panneer',149]],
  'Lemon Items': [['Gobi Lemon',120],['Babycorn Lemon',149],['Mushroom Lemon',149],['Panner Lemon',149]],
  'Pepper Dry / 65 Items': [['Gobi',120],['Babycorn',149],['Mushroom',149],['Paneer',149]],
  'Egg Items': [['Boiled Egg',40],['Egg Omlet',50],['Egg Burji',50],['Egg Lemon',80],['Egg Chilly',80],['Bread Omlet',70]],
  'Chicken Items': [['Chicken Kabab',99],['Boneless Chicken Kabab',149],['Chilly Chicken',149],['Chicken Manchurian',149],['Chicken 65',149],['Chicken Pepper Dry',149],['Lemon Chicken',149]]
}

const imageOverridesKey = 'kk-cafe-menu-image-overrides'

export function getMenuImageOverrides(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(imageOverridesKey) || '{}') as Record<string, string>
  } catch {
    return {}
  }
}

export function saveMenuImage(id: string, image: string) {
  const overrides = getMenuImageOverrides()
  overrides[id] = image
  localStorage.setItem(imageOverridesKey, JSON.stringify(overrides))
}

export const categories = Object.keys(officialMenu)
export const menu: MenuItem[] = (() => {
  const overrides = getMenuImageOverrides()
  return Object.entries(officialMenu).flatMap(([category, items], categoryIndex) =>
    items.map(([name, price], itemIndex) => {
      const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-')
      return {
        id,
        name,
        category,
        price,
        description: `${name} — freshly prepared at KK CAFÉ.`,
        image: overrides[id] || `https://loremflickr.com/800/600/${encodeURIComponent(`${name} food`)}?lock=${categoryIndex * 100 + itemIndex + 1}`,
        available: true
      }
    })
  )
})()
