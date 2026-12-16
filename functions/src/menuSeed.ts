import { initializeApp } from 'firebase-admin/app'
import { FieldValue, getFirestore } from 'firebase-admin/firestore'

const menu: Record<string, [string, number][]> = {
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

export async function seedMenu() {
  initializeApp()
  const db = getFirestore()
  const batch = db.batch()
  for (const [categoryIndex, [category, items]] of Object.entries(menu).entries()) {
    batch.set(db.collection('categories').doc(category.toLowerCase().replace(/[^a-z0-9]+/g, '-')), { name: category, active: true })
    for (const [itemIndex, [name, price]] of items.entries()) {
      const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-')
      const image = `https://loremflickr.com/800/600/${encodeURIComponent(`${name} food`)}?lock=${categoryIndex * 100 + itemIndex + 1}`
      batch.set(db.collection('foodItems').doc(id), { name, category, price, image, available: true, description: `${name} — freshly prepared at KK CAFÉ.`, updatedAt: FieldValue.serverTimestamp() })
    }
  }
  await batch.commit()
}
