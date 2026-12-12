"""
Default configurable material rates, ScrapCategory alignment, and multilingual
segregation/reuse knowledge templates for English, Hindi, and Hinglish.
"""
from decimal import Decimal
from apps.catalog.models import ScrapCategory
from apps.wasteintel.models import MaterialRate, WasteCategory, WasteUnit

DEFAULT_MATERIAL_CONFIGS = [
    {
        'material_key': WasteCategory.PLASTIC,
        'display_name': 'Plastic',
        'catalog_name': 'Plastic',
        'catalog_desc': 'PET bottles, HDPE containers, clean packaging plastics',
        'accepted_items': 'PET Bottles, Milk Pouches (clean), HDPE Jars, Plastic Buckets',
        'rate_per_unit': Decimal('18.00'),
        'unit': WasteUnit.KG,
        'is_recyclable': True,
        'sort_order': 10,
    },
    {
        'material_key': WasteCategory.PAPER,
        'display_name': 'Paper',
        'catalog_name': 'Newspaper & Paper',
        'catalog_desc': 'Newspapers, office paper, books, magazines',
        'accepted_items': 'Newspapers, Office Paper, Magazines, Notebooks',
        'rate_per_unit': Decimal('14.00'),
        'unit': WasteUnit.KG,
        'is_recyclable': True,
        'sort_order': 20,
    },
    {
        'material_key': WasteCategory.CARDBOARD,
        'display_name': 'Cardboard',
        'catalog_name': 'Cardboard',
        'catalog_desc': 'Corrugated delivery boxes, cartons, packaging sheets',
        'accepted_items': 'Delivery Cartons, Corrugated Boxes, Shoe Boxes',
        'rate_per_unit': Decimal('12.00'),
        'unit': WasteUnit.KG,
        'is_recyclable': True,
        'sort_order': 30,
    },
    {
        'material_key': WasteCategory.METAL,
        'display_name': 'Metal',
        'catalog_name': 'Metal Scrap',
        'catalog_desc': 'Iron, steel, aluminium cans, copper wires, brass',
        'accepted_items': 'Aluminium Cans, Steel Utensils, Iron Rods, Copper Wire',
        'rate_per_unit': Decimal('35.00'),
        'unit': WasteUnit.KG,
        'is_recyclable': True,
        'sort_order': 40,
    },
    {
        'material_key': WasteCategory.GLASS,
        'display_name': 'Glass',
        'catalog_name': 'Glass Bottles',
        'catalog_desc': 'Unbroken glass bottles and jars (sorted by color if possible)',
        'accepted_items': 'Glass Bottles, Jam Jars, Beverage Bottles',
        'rate_per_unit': Decimal('5.00'),
        'unit': WasteUnit.KG,
        'is_recyclable': True,
        'sort_order': 50,
    },
    {
        'material_key': WasteCategory.EWASTE,
        'display_name': 'E-Waste',
        'catalog_name': 'E-Waste',
        'catalog_desc': 'Old phones, laptops, chargers, circuit boards, cables',
        'accepted_items': 'Old Phones, Chargers, Laptops, Cables, Keyboards',
        'rate_per_unit': Decimal('65.00'),
        'unit': WasteUnit.KG,
        'is_recyclable': True,
        'sort_order': 60,
    },
    {
        'material_key': WasteCategory.ORGANIC,
        'display_name': 'Organic Waste',
        'catalog_name': 'Organic Waste',
        'catalog_desc': 'Kitchen scraps, fruit/vegetable peels, garden trimmings (compostable)',
        'accepted_items': 'Fruit Peels, Vegetable Scraps, Garden Leaves, Coffee Grounds',
        'rate_per_unit': Decimal('0.00'),
        'unit': WasteUnit.KG,
        'is_recyclable': False,
        'sort_order': 70,
    },
    {
        'material_key': WasteCategory.TEXTILES,
        'display_name': 'Textiles',
        'catalog_name': 'Textiles & Cloth',
        'catalog_desc': 'Clean cotton clothes, bedsheets, denim, reusable fabric',
        'accepted_items': 'Clean Cotton Clothes, Old Jeans, Bedsheets, Towels',
        'rate_per_unit': Decimal('10.00'),
        'unit': WasteUnit.KG,
        'is_recyclable': True,
        'sort_order': 80,
    },
    {
        'material_key': WasteCategory.OTHER,
        'display_name': 'Other / Mixed Waste',
        'catalog_name': 'Mixed Recyclables',
        'catalog_desc': 'Mixed or multi-material items requiring manual sorting',
        'accepted_items': 'Mixed Dry Scrap (subject to on-site sorting)',
        'rate_per_unit': Decimal('5.00'),
        'unit': WasteUnit.KG,
        'is_recyclable': True,
        'sort_order': 90,
    },
]

GUIDANCE_LIBRARY = {
    WasteCategory.PLASTIC: {
        'en': {
            'segregation': 'Rinse food/liquid residue, remove caps if different polymer, crush bottles, and keep in the dry recyclables bin.',
            'disposal': 'Hand over clean dry plastic to a Trashhood collector or authorized dry-waste MRF; avoid burning.',
            'reuse': ['Refill sturdy HDPE containers for storage', 'Use PET bottles as DIY planters or drip-irrigation bottles', 'Send clean wrappers for eco-brick projects'],
        },
        'hi': {
            'segregation': 'बोतल या डिब्बे को पानी से हल्का धोकर सुखा लें, ढक्कन अलग करें और सूखे रीसायकल बिन में रखें।',
            'disposal': 'साफ सूखा प्लास्टिक Trashhood कलेक्टर या अधिकृत रीसाइक्लिंग केंद्र को दें; इसे जलाएं नहीं।',
            'reuse': ['मजबूत प्लास्टिक जार को स्टोरेज के लिए दोबारा उपयोग करें', 'PET बोतलों से पौधों के गमले या ड्रिप सिंचाई बनाएं', 'साफ रैपर से इको-ब्रिक तैयार करें'],
        },
        'hinglish': {
            'segregation': 'Plastic bottles ya dabbe ko halka rinse karke sukha lo, aur dry recyclables bag mein alag rakho.',
            'disposal': 'Saaf dry plastic ko Trashhood collector ya dry-waste recycling center ko dein; bilkul jalayein nahi.',
            'reuse': ['Strong HDPE dabbe storage ke liye reuse karein', 'PET bottles se DIY planters ya garden drip bana sakte hain', 'Clean wrappers ko eco-brick banane mein use karein'],
        },
    },
    WasteCategory.PAPER: {
        'en': {
            'segregation': 'Keep paper dry and flat; separate laminated or food-soiled paper (soiled paper belongs in compost/rejects).',
            'disposal': 'Bundle dry newspapers, books, and office sheets for Trashhood paper recycling pickup.',
            'reuse': ['Use blank backs of office sheets for rough notes', 'Shred non-glossy scrap paper as packaging filler or compost brown carbon'],
        },
        'hi': {
            'segregation': 'कागज को सूखा और सीधा रखें; गीला या तेल लगा कागज अलग कर दें क्योंकि वह रीसायकल नहीं होता।',
            'disposal': 'अखबार, किताबें और ऑफिस पेपर बांधकर Trashhood रीसाइक्लिंग पिकअप के लिए रखें।',
            'reuse': ['एक तरफ छपे कागज को रफ नोट्स के लिए इस्तेमाल करें', 'बिना चमक वाले कटे कागज को पैकिंग या खाद बनाने में उपयोग करें'],
        },
        'hinglish': {
            'segregation': 'Paper ko dry aur flat rakho; laminated ya oil/food laga paper alag kar do.',
            'disposal': 'Dry newspapers, notebooks aur office sheets bundle karke Trashhood pickup ke liye schedule karein.',
            'reuse': ['One-sided printed paper ko rough notes ke liye use karein', 'Shredded plain paper ko packing filler ya composting mein add karein'],
        },
    },
    WasteCategory.CARDBOARD: {
        'en': {
            'segregation': 'Flatten boxes to save space, peel off plastic packing tape and shipping labels, and keep away from moisture.',
            'disposal': 'Stack flattened corrugated boxes in a dry area for Trashhood collector pickup.',
            'reuse': ['Reuse sturdy cartons for moving or storage', 'Use plain cardboard sheets as weed-barrier mulch in gardens'],
        },
        'hi': {
            'segregation': 'गत्ते के डिब्बों को चपटा कर लें, प्लास्टिक टेप और लेबल हटा दें, और नमी से बचाकर रखें।',
            'disposal': 'सूखे चपटे गत्ते को इकट्ठा करके Trashhood कलेक्टर को दें।',
            'reuse': ['मजबूत डिब्बों को सामान रखने या पैकिंग के लिए फिर से उपयोग करें', 'सादे गत्ते को बगीचे में मल्च के रूप में इस्तेमाल करें'],
        },
        'hinglish': {
            'segregation': 'Carton boxes ko flatten kar lo, plastic tape hata do, aur gila hone se bachao.',
            'disposal': 'Flattened dry cardboard stack karke Trashhood collector ko handover karein.',
            'reuse': ['Achhe boxes storage ya shifting ke liye reuse karein', 'Plain cardboard sheets ko garden mulching ke liye use kar sakte hain'],
        },
    },
    WasteCategory.METAL: {
        'en': {
            'segregation': 'Separate ferrous (iron/steel) from non-ferrous (aluminium/copper) if possible; rinse cans and watch for sharp edges.',
            'disposal': 'Store safely in a sturdy sack or box for Trashhood metal scrap weighing and high-value recycling.',
            'reuse': ['Clean tin cans make durable tool holders or planters', 'Copper and aluminium retain near-100% value when melted and recycled'],
        },
        'hi': {
            'segregation': 'लोहा/स्टील और एल्यूमीनियम/तांबा हो सके तो अलग रखें; डिब्बों को धो लें और नुकीले किनारों से सावधान रहें।',
            'disposal': 'धातु के कबाड़ को सुरक्षित थैले में रखकर Trashhood कलेक्टर से तौलवाएं और रीसायकल कराएं।',
            'reuse': ['साफ टिन के डिब्बों को पेन/टूल स्टैंड या गमले की तरह उपयोग करें', 'तांबा और एल्यूमीनियम रीसायकल होकर फिर से उच्च गुणवत्ता की धातु बनते हैं'],
        },
        'hinglish': {
            'segregation': 'Iron/steel aur aluminium/copper ko alag rakhein toh better rate milta hai; sharp edges wrap kar dein.',
            'disposal': 'Metal scrap ko sturdy bag mein rakh kar Trashhood collector se on-site weigh karwayein.',
            'reuse': ['Clean metal tins ko organizers ya planters bana sakte hain', 'Copper aur aluminium 100% recyclable hote hain aur high scrap value dete hain'],
        },
    },
    WasteCategory.GLASS: {
        'en': {
            'segregation': 'Rinse jars and bottles, remove metal lids (recycle separately), and wrap broken glass carefully in newspaper with a warning label.',
            'disposal': 'Keep intact bottles upright in a carton for Trashhood pickup; never mix broken glass with loose wet waste.',
            'reuse': ['Sterilize glass jars for pantry spice/pickle storage', 'Use decorative bottles as vases or water containers'],
        },
        'hi': {
            'segregation': 'कांच की बोतलें धो लें, धातु के ढक्कन अलग करें, और टूटे कांच को अखबार में लपेटकर चेतावनी लिखें।',
            'disposal': 'साबुत बोतलों को डिब्बे में सुरक्षित रखकर Trashhood कलेक्टर को दें; टूटा कांच गीले कचरे में न मिलाएं।',
            'reuse': ['कांच के जार को रसोई में मसाले या अचार रखने के लिए दोबारा उपयोग करें', 'बोतलों को सजावट या पानी रखने के लिए इस्तेमाल करें'],
        },
        'hinglish': {
            'segregation': 'Glass bottles rinse karo, metal caps alag nikalo; agar glass toota hai toh newspaper mein wrap karke label lagao.',
            'disposal': 'Safe carton mein rakh kar Trashhood pickup schedule karein; loose wet waste mein kabhi mat daalo.',
            'reuse': ['Glass jars ko kitchen spices aur pickles store karne ke liye reuse karein', 'Bottles ko flower vase ya decor ke liye use kar sakte hain'],
        },
    },
    WasteCategory.EWASTE: {
        'en': {
            'segregation': 'Never throw electronics or batteries in household bins. Back up and wipe personal data, and tape battery terminals if loose.',
            'disposal': 'Hand over only to certified e-waste recyclers or Trashhood e-waste pickup to recover copper/gold and prevent toxic lead/mercury leaks.',
            'reuse': ['Donate working old phones/chargers or repurpose old smartphones as security/webcam monitors', 'Salvage working USB cables and adapters'],
        },
        'hi': {
            'segregation': 'इलेक्ट्रॉनिक सामान या बैटरी को कभी सामान्य कूड़े में न डालें। निजी डेटा हटा दें और खुली बैटरी के सिरे टेप से ढकें।',
            'disposal': 'ई-कचरा केवल प्रमाणित रीसायकलर या Trashhood ई-वेस्ट पिकअप को दें ताकि जहरीले तत्व मिट्टी/पानी में न मिलें।',
            'reuse': ['चलने वाले पुराने फोन या चार्जर दान करें या पुराने फोन को कैमरा/मॉनिटर की तरह उपयोग करें', 'सही केबल और एडॉप्टर संभालकर रखें'],
        },
        'hinglish': {
            'segregation': 'E-waste aur batteries ko kabhi normal dustbin mein mat daalo. Data wipe karo aur loose batteries ke terminals tape karo.',
            'disposal': 'Certified e-waste recycler ya Trashhood e-waste pickup ke through hi dispose karein — toxic metals leak hone se bachte hain.',
            'reuse': ['Working old phones donate karein ya home monitor/clock ki tarah reuse karein', 'Working chargers aur cables backup ke liye rakh sakte hain'],
        },
    },
    WasteCategory.ORGANIC: {
        'en': {
            'segregation': 'Keep wet food scraps, peels, and garden waste in a green wet-waste bin; remove all plastic bags, foil, and stickers.',
            'disposal': 'Compost at home or hand over to municipal green/wet waste collection; organic waste is normally composted rather than sold as dry scrap.',
            'reuse': ['Turn kitchen peels into nutrient-rich home compost or bio-enzyme cleaner', 'Dry garden leaves to make carbon-rich mulch for plants'],
        },
        'hi': {
            'segregation': 'सब्जी/फल के छिलके और बचा खाना हरे गीले कूड़ेदान में रखें; इसमें से प्लास्टिक थैली और रैपर पूरी तरह निकाल दें।',
            'disposal': 'घर पर खाद (कम्पोस्ट) बनाएं या नगर निगम की गीले कचरे की गाड़ी को दें; जैविक कचरा सूखे कबाड़ के रूप में नहीं बिकता।',
            'reuse': ['रसोई के छिलकों से पौधों के लिए जैविक खाद या बायो-एंजाइम बनाएं', 'सूखी पत्तियों से गमलों के लिए मल्च तैयार करें'],
        },
        'hinglish': {
            'segregation': 'Wet kitchen waste aur peels ko green bin mein rakhein; plastic bags ya wrappers bilkul alag kar dein.',
            'disposal': 'Home composting karein ya municipal wet-waste collection mein dein; organic waste dry scrap ki tarah sell nahi hota.',
            'reuse': ['Fruit/veg peels se home compost ya citrus bio-enzyme bana sakte hain', 'Garden leaves ko dry karke compost carbon mix mein use karein'],
        },
    },
    WasteCategory.TEXTILES: {
        'en': {
            'segregation': 'Keep clothes/fabrics clean, dry, and free from oil or mould; separate wearable garments from torn rags.',
            'disposal': 'Donate wearable items; send clean non-wearable cotton/denim for textile recycling or Trashhood pickup.',
            'reuse': ['Donate gently used clothes to local shelters', 'Cut old cotton T-shirts into cleaning rags or reusable tote bags'],
        },
        'hi': {
            'segregation': 'कपड़ों को सूखा और साफ रखें (तेल या फफूंदी न हो); पहनने लायक कपड़ों को फटे कपड़ों से अलग रखें।',
            'disposal': 'अच्छे कपड़े दान करें और साफ सूती/डेनिम के पुराने कपड़े टेक्सटाइल रीसाइक्लिंग या Trashhood पिकअप को दें।',
            'reuse': ['पहनने योग्य कपड़े जरूरतमंदों या दान केंद्र को दें', 'पुराने सूती कपड़ों से सफाई के कपड़े या कपड़े के थैले बनाएं'],
        },
        'hinglish': {
            'segregation': 'Kapde clean aur dry rakhein; wearable clothes aur torn cotton rags ko alag sort karein.',
            'disposal': 'Wearable kapde donate karein; bache hue clean cotton/denim ko textile recycling ya Trashhood pickup mein dein.',
            'reuse': ['Good condition clothes NGOs ko donate karein', 'Old cotton t-shirts ko dusting cloths ya DIY cloth bags bana sakte hain'],
        },
    },
    WasteCategory.OTHER: {
        'en': {
            'segregation': 'Sort mixed items into dry recyclables (plastic, paper, metal, glass), wet organics, and hazardous/e-waste before collection.',
            'disposal': 'Clean dry mixed items can be inspected on-site by a Trashhood collector; contaminated items go to municipal reject waste.',
            'reuse': ['Separate intact jars, boxes, and working hardware before discarding'],
        },
        'hi': {
            'segregation': 'मिले-जुले कचरे को सूखे रीसायकल (प्लास्टिक, कागज, धातु, कांच), गीले कचरे और ई-वेस्ट में अलग करें।',
            'disposal': 'साफ सूखे मिश्रित सामान की जांच Trashhood कलेक्टर मौके पर करेंगे; गंदा कचरा नगर निगम के रिजेक्ट बिन में डालें।',
            'reuse': ['फेंकने से पहले सही डिब्बे, जार और काम की चीजें अलग निकाल लें'],
        },
        'hinglish': {
            'segregation': 'Mixed waste ko dry recyclables, wet organic aur e-waste mein sort kar lo before pickup.',
            'disposal': 'Dry mixed items Trashhood collector on-site verify karke categorize karenge; contaminated waste municipal reject bin mein dein.',
            'reuse': ['Discard karne se pehle usable boxes, jars aur fittings alag nikal lein'],
        },
    },
}

DISCLAIMERS = {
    'en': 'Indicative estimate only — not a guaranteed selling price. Final payout is confirmed after on-site weighing and quality inspection.',
    'hi': 'यह केवल अनुमानित मूल्य है — गारंटीड बिक्री मूल्य नहीं। अंतिम भुगतान मौके पर तौल और गुणवत्ता जांच के बाद तय होगा।',
    'hinglish': 'Yeh sirf estimated value hai — guaranteed selling price nahi hai. Final payout on-site weighing aur quality check ke baad confirm hoga.',
}


def ensure_default_material_rates():
    """
    Idempotently seeds MaterialRate and matching ScrapCategory entries if absent.
    Safe to call on startup/requests; preserves any admin-edited prices.
    """
    rates = []
    for cfg in DEFAULT_MATERIAL_CONFIGS:
        category = ScrapCategory.objects.filter(name__iexact=cfg['catalog_name']).first()
        if category is None:
            # Also try partial match for existing seeded catalogs like 'Newspaper'
            if cfg['material_key'] == WasteCategory.PAPER:
                category = ScrapCategory.objects.filter(name__icontains='paper').first()
            elif cfg['material_key'] == WasteCategory.METAL:
                category = ScrapCategory.objects.filter(name__icontains='iron').first()
            else:
                category = ScrapCategory.objects.filter(name__icontains=cfg['display_name']).first()

        if category is None:
            category = ScrapCategory.objects.create(
                name=cfg['catalog_name'],
                description=cfg['catalog_desc'],
                accepted_items=cfg['accepted_items'],
                base_price_per_kg=cfg['rate_per_unit'],
                unit=cfg['unit'],
                sort_order=cfg['sort_order'],
                is_active=cfg['is_recyclable'],
            )

        en_tips = GUIDANCE_LIBRARY[cfg['material_key']]['en']
        rate, _ = MaterialRate.objects.get_or_create(
            material_key=cfg['material_key'],
            defaults={
                'display_name': cfg['display_name'],
                'scrap_category': category,
                'rate_per_unit': cfg['rate_per_unit'],
                'unit': cfg['unit'],
                'is_recyclable': cfg['is_recyclable'],
                'default_segregation_tip': en_tips['segregation'],
                'default_reuse_tip': '; '.join(en_tips['reuse']),
                'is_active': True,
            },
        )
        if rate.scrap_category_id is None:
            rate.scrap_category = category
            rate.save(update_fields=['scrap_category'])
        rates.append(rate)
    return rates
