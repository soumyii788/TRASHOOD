import plasticImg from '../assets/pictures/plastic.jpg'
import paperImg from '../assets/pictures/paper.jpg'
import metalImg from '../assets/pictures/metal.jpg'
import copperImg from '../assets/pictures/copper.jpg'
import glassImg from '../assets/pictures/glass.jpg'
import ewasteImg from '../assets/pictures/ewaste.jpg'
import mixedImg from '../assets/pictures/mixed.jpg'
import organicImg from '../assets/pictures/organic.jpg'
import textilesImg from '../assets/pictures/textiles.jpg'
import sustainabilityImg from '../assets/pictures/sustainability.jpg'

import cardboardPlate from '../assets/pictures/plates/cardboard.svg'
import rubberPlate from '../assets/pictures/plates/rubber.svg'
import woodPlate from '../assets/pictures/plates/wood.svg'
import walletPlate from '../assets/pictures/plates/wallet.svg'
import pickupPlate from '../assets/pictures/plates/pickup.svg'
import schedulePlate from '../assets/pictures/plates/schedule.svg'
import weighingPlate from '../assets/pictures/plates/weighing.svg'
import wasteintelPlate from '../assets/pictures/plates/wasteintel.svg'
import catalogPlate from '../assets/pictures/plates/catalog.svg'
import analyticsPlate from '../assets/pictures/plates/analytics.svg'
import pricelistPlate from '../assets/pictures/plates/pricelist.svg'
import verifiedPlate from '../assets/pictures/plates/verified.svg'
import collectorPlate from '../assets/pictures/plates/collector.svg'
import householdPlate from '../assets/pictures/plates/household.svg'
import businessPlate from '../assets/pictures/plates/business.svg'
import locationPlate from '../assets/pictures/plates/location.svg'
import searchEmptyPlate from '../assets/pictures/plates/search-empty.svg'
import bikePlate from '../assets/pictures/plates/bike.svg'
import tempoPlate from '../assets/pictures/plates/tempo.svg'
import emailPlate from '../assets/pictures/plates/email.svg'
import phonePlate from '../assets/pictures/plates/phone.svg'
import clockPlate from '../assets/pictures/plates/clock.svg'

export const PICTURES = {
  // Scrap material photography & plates
  plastic: { src: plasticImg, alt: 'Sorted PET and HDPE plastic containers' },
  paper: { src: paperImg, alt: 'Bundled newspapers and office paper' },
  cardboard: { src: cardboardPlate, alt: 'Stacked corrugated cardboard cartons' },
  metal: { src: metalImg, alt: 'Sorted scrap steel, iron, and aluminium' },
  copper: { src: copperImg, alt: 'Stripped copper wire coils and pipes' },
  glass: { src: glassImg, alt: 'Sorted clear, green, and amber glass bottles' },
  ewaste: { src: ewasteImg, alt: 'Disassembled circuit boards, laptops, and electronics' },
  organic: { src: organicImg, alt: 'Compostable organic scraps and foliage' },
  textiles: { src: textilesImg, alt: 'Folded cotton and woven textiles' },
  mixed: { src: mixedImg, alt: 'Mixed dry recyclables ready for sorting' },
  rubber: { src: rubberPlate, alt: 'Recyclable rubber and tyre scrap' },
  wood: { src: woodPlate, alt: 'Seasoned scrap timber and wood planks' },
  sustainability: { src: sustainabilityImg, alt: 'Reusable sustainable household items' },

  // Operational & domain studio plates
  wallet: { src: walletPlate, alt: 'Digital wallet and instant payouts' },
  pickup: { src: pickupPlate, alt: 'Commercial scrap collection van' },
  schedule: { src: schedulePlate, alt: 'Pickup scheduling calendar' },
  weighing: { src: weighingPlate, alt: 'Calibrated digital weighing scale' },
  wasteintel: { src: wasteintelPlate, alt: 'WasteIntel optical material analysis' },
  catalog: { src: catalogPlate, alt: 'Structured scrap material catalog' },
  analytics: { src: analyticsPlate, alt: 'Waste intelligence analytics and pricing' },
  pricelist: { src: pricelistPlate, alt: 'Dynamic scrap rate directory' },
  verified: { src: verifiedPlate, alt: 'Verified security and account status' },
  collector: { src: collectorPlate, alt: 'Verified Trashhood field collector' },
  household: { src: householdPlate, alt: 'Residential household property' },
  business: { src: businessPlate, alt: 'Commercial business facility' },
  location: { src: locationPlate, alt: 'Geolocated pickup coordinates' },
  'search-empty': { src: searchEmptyPlate, alt: 'No matching records found' },
  bike: { src: bikePlate, alt: 'Two-wheeler collection courier' },
  tempo: { src: tempoPlate, alt: 'Three-wheeler commercial carrier' },
  email: { src: emailPlate, alt: 'Email contact' },
  phone: { src: phonePlate, alt: 'Telephone support' },
  clock: { src: clockPlate, alt: 'Operating hours' },
}

const CATEGORY_MATCHERS = [
  [['copper'], 'copper'],
  [['cardboard', 'carton', 'corrugated'], 'cardboard'],
  [['paper', 'newspaper', 'magazine', 'book'], 'paper'],
  [['plastic', 'pet', 'hdpe', 'polymer'], 'plastic'],
  [['e-waste', 'ewaste', 'electron', 'laptop', 'phone', 'circuit'], 'ewaste'],
  [['iron', 'steel', 'aluminium', 'aluminum', 'metal', 'brass'], 'metal'],
  [['glass', 'bottle', 'jar'], 'glass'],
  [['organic', 'compost', 'kitchen', 'garden', 'food'], 'organic'],
  [['textile', 'cloth', 'fabric', 'garment', 'denim'], 'textiles'],
  [['rubber', 'tyre', 'tire'], 'rubber'],
  [['wood', 'timber'], 'wood'],
]

export function getCategoryPicture(name = '', customIconUrl = '') {
  if (customIconUrl) {
    return { src: customIconUrl, alt: name || 'Scrap category' }
  }
  const lower = String(name).toLowerCase()
  for (const [keywords, key] of CATEGORY_MATCHERS) {
    if (keywords.some((kw) => lower.includes(kw))) {
      return PICTURES[key]
    }
  }
  return PICTURES.mixed
}

export function getVehiclePicture(vehicleType = 'BIKE') {
  const key = String(vehicleType).toUpperCase()
  if (key === 'TRUCK') return PICTURES.pickup
  if (key === 'TEMPO') return PICTURES.tempo
  return PICTURES.bike
}

export function getAddressPicture(label = 'OTHER') {
  const key = String(label).toUpperCase()
  if (key === 'HOME') return PICTURES.household
  if (key === 'OFFICE') return PICTURES.business
  return PICTURES.location
}
