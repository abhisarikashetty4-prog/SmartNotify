export const PRICE_UNAVAILABLE_MESSAGE = "Price information currently unavailable.";

/**
 * Curated ICAR / State Agricultural University reference catalogue covering major Indian agricultural seed crops.
 * Contains agronomic characteristics only; never invents prices or retail shop availability.
 */
export const SEED_CATALOGUE = [
    {
        id: "paddy-bpt5204",
        seedName: "Paddy Seeds (Sona Masoori)",
        variety: "BPT 5204",
        cropType: "Paddy",
        season: "Kharif (June – November)",
        soilAndClimate: "Fertile clay loam to alluvial soil; warm humid tropical/subtropical climate (22°C – 34°C)",
        growingDuration: "145 – 150 days",
        characteristics: "Medium-slender grain, superior cooking quality, moderate lodging resistance, popular irrigated Kharif variety",
        growingConditions: "Transplanting at 21–25 days nursery age; maintain 2–5 cm standing water during vegetative growth",
        agmarknetCommodity: "Paddy(Dhan)(Common)"
    },
    {
        id: "paddy-mtu1010",
        seedName: "Paddy Seeds (Cottondora Sannalu)",
        variety: "MTU 1010",
        cropType: "Paddy",
        season: "Kharif & Rabi",
        soilAndClimate: "Well-drained loamy to clayey irrigated paddy soils; warm climate",
        growingDuration: "120 – 125 days",
        characteristics: "Short-duration semi-dwarf plant, long-slender grains, tolerant to BPH and blast",
        growingConditions: "Timely weed control in first 30 days after transplanting and balanced basal NPK application",
        agmarknetCommodity: "Paddy(Dhan)(Common)"
    },
    {
        id: "maize-ganga11",
        seedName: "Maize Seeds",
        variety: "Ganga 11 (Hybrid)",
        cropType: "Maize",
        season: "Kharif & Rabi",
        soilAndClimate: "Well-drained deep sandy loam to medium black soil (pH 6.0 – 7.5); 20°C – 32°C",
        growingDuration: "95 – 105 days",
        characteristics: "Flint orange-yellow grain hybrid, good cob filling, moderate tolerance to downy mildew and stalk rot",
        growingConditions: "Ridge and furrow sowing at 60 x 20 cm spacing; avoid waterlogging at seedling stage",
        agmarknetCommodity: "Maize"
    },
    {
        id: "maize-dhm117",
        seedName: "Maize Seeds",
        variety: "DHM 117",
        cropType: "Maize",
        season: "Kharif & Rabi",
        soilAndClimate: "Fertile medium to heavy well-drained soils; moderate rainfall or assured irrigation",
        growingDuration: "95 – 100 days",
        characteristics: "Single-cross bold yellow grain hybrid suited for rainfed and irrigated belts",
        growingConditions: "Critical irrigation stages: knee-high, tasseling, silking, and grain filling",
        agmarknetCommodity: "Maize"
    },
    {
        id: "wheat-hd2967",
        seedName: "Wheat Seeds",
        variety: "HD 2967",
        cropType: "Wheat",
        season: "Rabi (November – April)",
        soilAndClimate: "Well-drained clay loam or loam soil; cool winter vegetative stage (12°C – 24°C)",
        growingDuration: "135 – 145 days",
        characteristics: "Amber medium-bold grain, strong straw strength, good tolerance to yellow and brown rust",
        growingConditions: "Crown root initiation (21 days after sowing) irrigation is essential; timely sowing gives optimal tillering",
        agmarknetCommodity: "Wheat"
    },
    {
        id: "wheat-gw322",
        seedName: "Wheat Seeds",
        variety: "GW 322",
        cropType: "Wheat",
        season: "Rabi (November – March)",
        soilAndClimate: "Medium to heavy loam soils with assured winter irrigation; dry mild winters",
        growingDuration: "120 – 130 days",
        characteristics: "Semi-dwarf high-tillering variety suitable for central and peninsular wheat belts",
        growingConditions: "Line sowing at 20–22.5 cm row spacing; 4–5 scheduled irrigations at critical stages",
        agmarknetCommodity: "Wheat"
    },
    {
        id: "ragi-gpu28",
        seedName: "Ragi Seeds (Finger Millet)",
        variety: "GPU 28",
        cropType: "Ragi",
        season: "Kharif (June – October)",
        soilAndClimate: "Red sandy loam to loamy soils; semi-arid dryland and rainfed conditions (20°C – 32°C)",
        growingDuration: "110 – 115 days",
        characteristics: "Widely grown Karnataka variety with high neck and finger blast resistance and good fodder yield",
        growingConditions: "Row spacing 22.5–30 cm; thrives with moderate rainfall (500–900 mm)",
        agmarknetCommodity: "Ragi (Finger Millet)"
    },
    {
        id: "ragi-ml365",
        seedName: "Ragi Seeds (Finger Millet)",
        variety: "ML 365",
        cropType: "Ragi",
        season: "Kharif",
        soilAndClimate: "Red and lateritic rainfed dryland soils; drought-prone areas",
        growingDuration: "105 – 110 days",
        characteristics: "Drought-tolerant medium-duration finger millet suitable for delayed monsoons",
        growingConditions: "Thinning at 15–20 days after sowing and intercultivation to conserve soil moisture",
        agmarknetCommodity: "Ragi (Finger Millet)"
    },
    {
        id: "jowar-csh14",
        seedName: "Jowar Seeds (Sorghum)",
        variety: "CSH 14",
        cropType: "Jowar",
        season: "Kharif (June – October)",
        soilAndClimate: "Medium deep black to red loamy soils; semi-arid warm climate",
        growingDuration: "100 – 105 days",
        characteristics: "Early-maturing Kharif hybrid with pearly white bold grain and escape against terminal drought",
        growingConditions: "Row spacing 45 cm; good drainage and timely shoot-fly management on late sowings",
        agmarknetCommodity: "Jowar(Sorghum)"
    },
    {
        id: "jowar-m351",
        seedName: "Jowar Seeds (Maldandi)",
        variety: "M 35-1",
        cropType: "Jowar",
        season: "Rabi (September – February)",
        soilAndClimate: "Deep moisture-retentive black cotton soils (Vertisols); cool dry Rabi weather",
        growingDuration: "115 – 125 days",
        characteristics: "Renowned Rabi grain and fodder quality with lustrous bold white seeds and shoot-fly tolerance",
        growingConditions: "Conserve Kharif rainwater via compartmental bunding before Rabi sowing",
        agmarknetCommodity: "Jowar(Sorghum)"
    },
    {
        id: "groundnut-tmv2",
        seedName: "Groundnut Seeds",
        variety: "TMV 2",
        cropType: "Groundnut",
        season: "Kharif & Summer",
        soilAndClimate: "Friable light sandy loam / red loam soils (pH 6.0 – 7.0); warm dry climate",
        growingDuration: "100 – 105 days",
        characteristics: "Bunch type Spanish variety with uniform pod maturity and good oil content",
        growingConditions: "Well-pulverized soil for easy peg penetration; apply gypsum at flowering for pod filling",
        agmarknetCommodity: "Groundnut"
    },
    {
        id: "groundnut-gpbd4",
        seedName: "Groundnut Seeds",
        variety: "GPBD 4",
        cropType: "Groundnut",
        season: "Kharif & Rabi/Summer",
        soilAndClimate: "Red sandy loam and medium black soils; semi-arid tropics",
        growingDuration: "105 – 110 days",
        characteristics: "Spanish bunch variety with resistance to late leaf spot and rust diseases",
        growingConditions: "Avoid heavy clay soils that harden during pegging and harvesting",
        agmarknetCommodity: "Groundnut"
    },
    {
        id: "cotton-bg2",
        seedName: "Cotton Seeds — Bt Hybrid (BG-II)",
        variety: "Bollgard-II (BG-II Hybrid)",
        cropType: "Cotton",
        season: "Kharif (May – December)",
        soilAndClimate: "Deep black cotton and medium loamy soils; warm sunny climate (25°C – 36°C)",
        growingDuration: "160 – 180 days",
        characteristics: "Cry1Ac + Cry2Ab transgenic Bt cotton offering bollworm protection; packed with mandatory 5–10% non-Bt RIB refugia",
        growingConditions: "Timely sowing with onset of monsoon; monitor for whitefly/thrips/jassids",
        agmarknetCommodity: "Cotton"
    },
    {
        id: "cotton-dch32",
        seedName: "Cotton Seeds",
        variety: "DCH-32",
        cropType: "Cotton",
        season: "Kharif (May – December)",
        soilAndClimate: "Deep black cotton and fertile loamy soils; warm sunny climate (25°C – 36°C)",
        growingDuration: "170 – 190 days",
        characteristics: "Extra-long staple interspecific hybrid cotton valued for fine fiber length and spinning strength",
        growingConditions: "Assured irrigation during flowering and boll formation; strict IPM monitoring for sucking pests",
        agmarknetCommodity: "Cotton"
    },
    {
        id: "cotton-suraj",
        seedName: "Cotton Seeds",
        variety: "Suraj",
        cropType: "Cotton",
        season: "Kharif",
        soilAndClimate: "Medium to deep well-drained black soils; rainfed and irrigated belts",
        growingDuration: "150 – 160 days",
        characteristics: "Compact non-Bt straight variety with long staple fiber",
        growingConditions: "Closer spacing suited to medium soils; drain excess monsoon water promptly",
        agmarknetCommodity: "Cotton"
    },
    {
        id: "sunflower-kbsh44",
        seedName: "Sunflower Seeds",
        variety: "KBSH-44",
        cropType: "Sunflower",
        season: "Kharif, Rabi & Summer",
        soilAndClimate: "Deep fertile sandy loam to black soils (pH 6.5 – 8.0); photo-insensitive crop",
        growingDuration: "90 – 95 days",
        characteristics: "High-yielding single-cross hybrid with high oil percentage and tolerance to Alternaria blight",
        growingConditions: "Protective irrigation during bud initiation and seed filling; encourage bee pollination",
        agmarknetCommodity: "Sunflower"
    },
    {
        id: "pulses-tur-icp8863",
        seedName: "Pulses Seeds — Red Gram (Tur / Arhar)",
        variety: "ICP 8863 (Maruti)",
        cropType: "Pulses",
        season: "Kharif (June – January)",
        soilAndClimate: "Well-drained black or red loamy soils; sensitive to waterlogging",
        growingDuration: "155 – 165 days",
        characteristics: "Fusarium wilt-resistant medium-long duration red gram with reddish-brown medium seeds",
        growingConditions: "Ideal for intercropping with green gram, black gram, or soybean; sow on ridges in heavy soils",
        agmarknetCommodity: "Arhar (Tur/Red Gram)(Whole)"
    },
    {
        id: "pulses-gram-jg11",
        seedName: "Pulses Seeds — Bengal Gram (Chickpea)",
        variety: "JG 11",
        cropType: "Pulses",
        season: "Rabi (October – February)",
        soilAndClimate: "Residual moisture black cotton soils; cool dry winter climate",
        growingDuration: "95 – 105 days",
        characteristics: "Early-maturing Desi chickpea tolerant to Fusarium wilt and suitable for mechanical harvesting",
        growingConditions: "Seed treatment with Trichoderma/Rhizobium; avoid excess vegetative irrigation",
        agmarknetCommodity: "Bengal Gram(Gram)(Whole)"
    },
    {
        id: "pulses-moong-pusavishal",
        seedName: "Pulses Seeds — Green Gram (Moong)",
        variety: "Pusa Vishal",
        cropType: "Pulses",
        season: "Kharif & Summer",
        soilAndClimate: "Light loam to clay loam well-drained soils; warm weather",
        growingDuration: "60 – 65 days",
        characteristics: "Bold shiny green seeds, synchronous pod maturity, tolerant to Mungbean Yellow Mosaic Virus (MYMV)",
        growingConditions: "Short duration makes it well suited as a summer catch crop or intercrop",
        agmarknetCommodity: "Green Gram (Moong)(Whole)"
    },
    {
        id: "veg-tomato-arkarakshak",
        seedName: "Vegetable Seeds — Tomato",
        variety: "Arka Rakshak (F1 Hybrid)",
        cropType: "Vegetables",
        season: "Kharif, Rabi & Summer",
        soilAndClimate: "Well-drained sandy loam to red loam rich in organic matter (pH 6.0 – 7.0)",
        growingDuration: "130 – 140 days (harvest starts ~65–70 DAT)",
        characteristics: "Triple disease resistance (ToLCV, bacterial wilt, early blight), firm deep-red square-round fruits",
        growingConditions: "Raise healthy seedlings in raised bed/pro-trays for 25–28 days; stake indeterminate plants",
        agmarknetCommodity: "Tomato"
    },
    {
        id: "veg-onion-arkakalyan",
        seedName: "Vegetable Seeds — Onion",
        variety: "Arka Kalyan",
        cropType: "Vegetables",
        season: "Kharif & Late Kharif",
        soilAndClimate: "Friable sandy loam to silt loam soils with good drainage",
        growingDuration: "110 – 120 days after transplanting",
        characteristics: "Deep red medium-large bulbs with good storage life and moderate tolerance to purple blotch",
        growingConditions: "Transplant 45-day seedlings on raised beds; stop irrigation 10–15 days prior to neck-fall harvest",
        agmarknetCommodity: "Onion"
    },
    {
        id: "veg-okra-arkaanamika",
        seedName: "Vegetable Seeds — Okra (Bhindi)",
        variety: "Arka Anamika",
        cropType: "Vegetables",
        season: "Kharif & Summer",
        soilAndClimate: "Warm humid climate (24°C – 34°C); loose fertile loamy soils",
        growingDuration: "95 – 105 days (picking starts ~45–50 DAS)",
        characteristics: "Resistant to Yellow Vein Mosaic Virus (YVMV); tender dark-green five-ridged pods",
        growingConditions: "Soak seeds 12 hours before sowing; regular picking every 2–3 days keeps pods tender",
        agmarknetCommodity: "Bhindi(Ladies Finger)"
    },
    {
        id: "fruit-papaya-redlady",
        seedName: "Fruit Seeds — Papaya",
        variety: "Red Lady 786 (Hybrid)",
        cropType: "Fruits",
        season: "Year-round planting (spring / monsoon preferred)",
        soilAndClimate: "Deep well-drained sandy loam (never stagnant water); frost-free warm climate (22°C – 35°C)",
        growingDuration: "9 – 10 months to first harvest",
        characteristics: "Gynodioecious hybrid (every plant bears fruit), sweet red flesh, thick cavity, good transport quality",
        growingConditions: "Drip irrigation and windbreaks recommended; avoid heavy clay or flood-prone plots",
        agmarknetCommodity: "Papaya"
    },
    {
        id: "fruit-watermelon-arkamanik",
        seedName: "Fruit Seeds — Watermelon",
        variety: "Arka Manik",
        cropType: "Fruits",
        season: "Summer & Rabi (January – April)",
        soilAndClimate: "Sandy loam to river-bed soils; dry warm sunny weather for sugar accumulation",
        growingDuration: "95 – 110 days",
        characteristics: "Round-oval striped fruits with deep crimson sweet flesh and tolerance to powdery & downy mildew",
        growingConditions: "Raised beds with drip/mulch; reduce moisture slightly near fruit maturity for sweetness",
        agmarknetCommodity: "Water Melon"
    },
    {
        id: "paddy-ir64",
        seedName: "Paddy Seeds",
        variety: "IR 64",
        cropType: "Paddy",
        season: "Kharif & Rabi",
        soilAndClimate: "Well-drained loamy to clay loam irrigated paddy soils; warm tropical climate",
        growingDuration: "115 – 120 days",
        characteristics: "Medium-duration semi-dwarf high-yielding variety with long slender grains and wide adaptability",
        growingConditions: "Transplant 21-day seedlings at 20 x 15 cm; split nitrogen at basal, active tillering, and panicle initiation",
        agmarknetCommodity: "Paddy(Dhan)(Common)"
    },
    {
        id: "paddy-rnr15048",
        seedName: "Paddy Seeds (Telangana Sona)",
        variety: "RNR 15048",
        cropType: "Paddy",
        season: "Kharif & Rabi",
        soilAndClimate: "Irrigated clay loam and red sandy loam soils; low-to-moderate fertility friendly",
        growingDuration: "120 – 125 days",
        characteristics: "Short-slender superfine grain with low glycemic index, blast resistance, and early harvesting",
        growingConditions: "Closer spacing (15 x 15 cm); saves water compared to long-duration 150-day paddy varieties",
        agmarknetCommodity: "Paddy(Dhan)(Common)"
    },
    {
        id: "bajra-hhb67",
        seedName: "Bajra Seeds (Pearl Millet)",
        variety: "HHB 67 Improved",
        cropType: "Bajra",
        season: "Kharif & Summer (June – September)",
        soilAndClimate: "Light sandy loam to well-drained dryland soils; arid and semi-arid warm climate (25°C – 35°C)",
        growingDuration: "65 – 70 days",
        characteristics: "Extra-early maturing downy-mildew resistant hybrid ideal for scanty-rainfall and dryland zones",
        growingConditions: "Row spacing 45 cm; avoid water stagnation and ensure gap filling within 10 days of germination",
        agmarknetCommodity: "Bajra(Pearl Millet/Cumbu)"
    },
    {
        id: "groundnut-k6",
        seedName: "Groundnut Seeds",
        variety: "Kadiri 6 (K-6)",
        cropType: "Groundnut",
        season: "Kharif & Rabi/Summer",
        soilAndClimate: "Red sandy loam and light-textured friable soils; warm sunny climate",
        growingDuration: "100 – 105 days",
        characteristics: "Spanish bunch high-yielding bold-kernel variety with uniform pod setting and attractive rose testa",
        growingConditions: "Basal phosphorus and gypsum at 40–45 DAS along root zone for well-filled pods",
        agmarknetCommodity: "Groundnut"
    },
    {
        id: "sunflower-morden",
        seedName: "Sunflower Seeds",
        variety: "Morden (EC 68415 Selection)",
        cropType: "Sunflower",
        season: "Kharif, Rabi & Summer",
        soilAndClimate: "Well-drained loamy to black soils; tolerant to moderate drought",
        growingDuration: "80 – 85 days",
        characteristics: "Short-duration open-pollinated composite variety suitable for intercropping and catch cropping",
        growingConditions: "Critical irrigations at star-bud and grain-filling stages; avoid excessive nitrogen",
        agmarknetCommodity: "Sunflower"
    },
    {
        id: "pulses-urad-t9",
        seedName: "Pulses Seeds — Black Gram (Urad)",
        variety: "T-9 / PU 31",
        cropType: "Pulses",
        season: "Kharif & Summer",
        soilAndClimate: "Well-drained loamy to clay loam soils (pH 6.5 – 7.8); warm humid weather",
        growingDuration: "70 – 80 days",
        characteristics: "Compact erect bushes with bold black pods and Yellow Mosaic Virus (YMV) tolerance",
        growingConditions: "Rhizobium seed treatment prior to sowing; drain excess Kharif rain promptly",
        agmarknetCommodity: "Black Gram (Urd Beans)(Whole)"
    },
    {
        id: "pulses-cowpea-pusakomal",
        seedName: "Pulses Seeds — Cowpea (Lobia / Alasande)",
        variety: "Pusa Komal",
        cropType: "Pulses",
        season: "Kharif & Summer",
        soilAndClimate: "Sandy loam to clay loam soils; hardy drought-tolerant legume",
        growingDuration: "65 – 75 days",
        characteristics: "Bushy bacterial-blight tolerant variety cultivated for both dry pulse grains and tender green pods",
        growingConditions: "Row spacing 45 x 15 cm; minimal irrigation needed except at flowering in dry spells",
        agmarknetCommodity: "Cowpea (Lobia/Karamani)(Whole)"
    },
    {
        id: "pulses-horsegram-phg9",
        seedName: "Pulses Seeds — Horse Gram (Kulthi / Huruli)",
        variety: "PHG 9 / Paiyur 2",
        cropType: "Pulses",
        season: "Late Kharif & Rabi (Rainfed)",
        soilAndClimate: "Marginal gravelly, red loam, and poor dryland soils; hardy drought crop",
        growingDuration: "95 – 105 days",
        characteristics: "Low-input rainfed pulse crop restoring soil organic matter with high drought resilience",
        growingConditions: "Broad-cast or 30 cm line sowing using residual soil moisture after main Kharif crop",
        agmarknetCommodity: "Kulthi(Horse Gram)"
    },
    {
        id: "oilseed-sesame-tmv7",
        seedName: "Sesame Seeds (Til / Gingelly)",
        variety: "TMV 7",
        cropType: "Sesame",
        season: "Kharif, Rabi & Summer",
        soilAndClimate: "Well-drained sandy loam soils; sensitive to standing water and frost",
        growingDuration: "85 – 90 days",
        characteristics: "Shiny brown seed type with high (~50%) oil content and moderate tolerance to phyllody & root rot",
        growingConditions: "Mix seed with dry sand for uniform shallow sowing; thin seedlings at 15–20 DAS",
        agmarknetCommodity: "Sesamum(Sesame,Gingelly,Til)"
    },
    {
        id: "oilseed-soybean-js335",
        seedName: "Soybean Seeds",
        variety: "JS 335",
        cropType: "Soybean",
        season: "Kharif (June – October)",
        soilAndClimate: "Well-drained medium deep black cotton soils; warm moist monsoon climate",
        growingDuration: "95 – 100 days",
        characteristics: "Widely grown yellow-seeded commercial soybean variety with good pod clearance for mechanical harvest",
        growingConditions: "Gentle sowing at 3–4 cm depth; avoid high-temperature seed damage and stagnant water",
        agmarknetCommodity: "Soyabean"
    },
    {
        id: "oilseed-soybean-kds726",
        seedName: "Soybean Seeds (Phule Sangam)",
        variety: "KDS 726 (Phule Sangam)",
        cropType: "Soybean",
        season: "Kharif (June – October)",
        soilAndClimate: "Medium to deep Vertisol black soils (Deccan & Karnataka/Maharashtra belts)",
        growingDuration: "100 – 105 days",
        characteristics: "High-yielding rust-tolerant soybean variety with 18.5%–19.5% oil content and sturdy lodging resistance",
        growingConditions: "Broad-bed and furrow (BBF) sowing conserves moisture during dry spells and drains heavy rain",
        agmarknetCommodity: "Soyabean"
    },
    {
        id: "oilseed-mustard-pusabold",
        seedName: "Mustard Seeds (Rapeseed-Mustard)",
        variety: "Pusa Bold",
        cropType: "Mustard",
        season: "Rabi (October – February)",
        soilAndClimate: "Alluvial and sandy loam soils; cool clear winter weather during pod filling",
        growingDuration: "130 – 140 days",
        characteristics: "Bold dark brown seeds (~42% oil content) with synchronous branching and wide northern/central adaptability",
        growingConditions: "Apply recommended sulphur fertilizer for higher oil recovery; monitor aphids during flowering",
        agmarknetCommodity: "Mustard"
    },
    {
        id: "comm-sugarcane-co86032",
        seedName: "Sugarcane Planting Setts",
        variety: "Co 86032 (Nayana)",
        cropType: "Sugarcane",
        season: "Adsali, Pre-seasonal & Suru",
        soilAndClimate: "Deep well-drained fertile loamy to black clay loam soils; long sunny frost-free growing period",
        growingDuration: "11 – 14 months",
        characteristics: "Premier high-tonnage, high-sugar recovery variety tolerant to red rot and smut; propagated via disease-free setts/bud-chips",
        growingConditions: "Select 9–10 month seed-nursery setts with healthy buds; hot-water/carbendazim sett treatment prior to ridge planting",
        agmarknetCommodity: "Sugarcane"
    },
    {
        id: "comm-tobacco-bhagyashri",
        seedName: "Tobacco Seeds",
        variety: "Bhagyashri (Natu / Bidi Reference)",
        cropType: "Tobacco",
        season: "Kharif & Rabi",
        soilAndClimate: "Light sandy loam to medium black well-drained soils free of chlorine toxicity",
        growingDuration: "130 – 150 days after transplanting",
        characteristics: "Fine research-station seed lot (minute seeds sown in raised nursery beds; ~11,000–12,000 seeds/g)",
        growingConditions: "Sow lightly in sterilized raised nursery beds before transplanting vigorous seedlings at 45–50 days",
        agmarknetCommodity: "Tobacco"
    },
    {
        id: "veg-tomato-pusaruby",
        seedName: "Vegetable Seeds — Tomato",
        variety: "Pusa Ruby",
        cropType: "Vegetables",
        season: "Kharif, Rabi & Summer",
        soilAndClimate: "Fertile sandy loam to medium loam rich in organic compost (pH 6.0 – 7.0)",
        growingDuration: "115 – 125 days (first picking ~60 DAT)",
        characteristics: "Indeterminate open-pollinated classic early variety producing medium red uniform fruits",
        growingConditions: "Nursery bed seedling raising for 25–30 days; mulching reduces fruit rot",
        agmarknetCommodity: "Tomato"
    },
    {
        id: "veg-chilli-pusajwala",
        seedName: "Vegetable Seeds — Chilli (Mirchi)",
        variety: "Pusa Jwala",
        cropType: "Vegetables",
        season: "Kharif & Rabi",
        soilAndClimate: "Well-drained warm loamy to black soil (20°C – 32°C); sensitive to waterlogging",
        growingDuration: "140 – 160 days (green pickings start ~70 DAT)",
        characteristics: "Pungent slim light-green to bright-red fruits; tolerant to mites, thrips, and leaf curl virus",
        growingConditions: "Treat seed prior to nursery sowing; drip irrigation plus balanced potash supports sustained fruit flushes",
        agmarknetCommodity: "Green Chilli"
    },
    {
        id: "veg-brinjal-arkakeshav",
        seedName: "Vegetable Seeds — Brinjal (Eggplant)",
        variety: "Arka Keshav",
        cropType: "Vegetables",
        season: "Kharif, Rabi & Summer",
        soilAndClimate: "Deep fertile clay loam to silt loam soils with assured drainage",
        growingDuration: "135 – 150 days (harvest starts ~60 DAT)",
        characteristics: "Long glossy purple-red cluster brinjal resistant to bacterial wilt",
        growingConditions: "Transplant 30-day hardened seedlings; pheromone traps aid shoot & fruit borer IPM",
        agmarknetCommodity: "Brinjal"
    },
    {
        id: "veg-cabbage-goldenacre",
        seedName: "Vegetable Seeds — Cabbage",
        variety: "Golden Acre",
        cropType: "Vegetables",
        season: "Rabi / Cool Winter Season",
        soilAndClimate: "Sandy loam rich in organic matter; optimal head formation at 15°C – 22°C",
        growingDuration: "65 – 75 days after transplanting",
        characteristics: "Early round compact green heads (1.0 – 1.5 kg) with small core and uniform maturity",
        growingConditions: "Consistent shallow moisture; boron micronutrient prevents hollow stem",
        agmarknetCommodity: "Cabbage"
    },
    {
        id: "veg-cauliflower-snowball",
        seedName: "Vegetable Seeds — Cauliflower",
        variety: "Pusa Snowball K-1",
        cropType: "Vegetables",
        season: "Late Rabi / Cool Winter (November – March)",
        soilAndClimate: "Well-drained fertile loamy soil (pH 6.0 – 7.0); cool curd-initiation weather (10°C – 16°C)",
        growingDuration: "90 – 100 days after transplanting",
        characteristics: "Self-blanched compact snow-white curds tolerant to black rot",
        growingConditions: "Apply molybdenum & boron if leaf whiptail/browning appears in acidic soils",
        agmarknetCommodity: "Cauliflower"
    },
    {
        id: "veg-cucumber-poinsette",
        seedName: "Vegetable Seeds — Cucumber (Kheera)",
        variety: "Poinsette",
        cropType: "Vegetables",
        season: "Kharif & Summer",
        soilAndClimate: "Loose warm sandy loam to river-bed soils rich in FYM (22°C – 32°C)",
        growingDuration: "55 – 65 days",
        characteristics: "Dark-green cylindrical fruits resistant to downy mildew, powdery mildew, and anthracnose",
        growingConditions: "Trellis training maximizes clean uniform fruit set and air circulation",
        agmarknetCommodity: "Cucumbar(Kheera)"
    },
    {
        id: "veg-beans-arkakomal",
        seedName: "Vegetable Seeds — French Beans",
        variety: "Arka Komal (Selection 9)",
        cropType: "Vegetables",
        season: "Kharif, Rabi & Spring",
        soilAndClimate: "Well-drained light loam soils; mild frost-free weather (16°C – 28°C)",
        growingDuration: "65 – 70 days (tender pods ready ~45–50 DAS)",
        characteristics: "Bush type upright plants producing straight tender flat green pods with good keeping quality",
        growingConditions: "Direct seed sowing on raised beds or ridges; avoid saline or waterlogged clay soils",
        agmarknetCommodity: "French Beans (Frasbean)"
    },
    {
        id: "veg-carrot-pusakesar",
        seedName: "Vegetable Seeds — Carrot",
        variety: "Pusa Kesar",
        cropType: "Vegetables",
        season: "Rabi / Late Kharif",
        soilAndClimate: "Deep stone-free loose sandy loam soil (deep tilth for straight root development)",
        growingDuration: "85 – 95 days",
        characteristics: "Scarlet red tender juicy roots with narrow self-colored core and rich carotene content",
        growingConditions: "Use well-decomposed FYM (avoid fresh manure which causes forked roots); sow thinly on ridges",
        agmarknetCommodity: "Carrot"
    },
    {
        id: "veg-radish-pusachetki",
        seedName: "Vegetable Seeds — Radish (Mooli)",
        variety: "Pusa Chetki",
        cropType: "Vegetables",
        season: "Summer, Kharif & Early Rabi",
        soilAndClimate: "Friable light sandy loam soil free of hard clods",
        growingDuration: "40 – 45 days",
        characteristics: "Quick-maturing tropical variety with pure white medium-long mildly pungent roots free from pithiness",
        growingConditions: "Uniform ridge moisture prevents woody split roots; harvest promptly around 40–45 DAS",
        agmarknetCommodity: "Raddish"
    },
    {
        id: "fruit-muskmelon-haramadhu",
        seedName: "Fruit Seeds — Muskmelon (Kharbuja)",
        variety: "Hara Madhu",
        cropType: "Fruits",
        season: "Summer (January – April)",
        soilAndClimate: "Deep well-drained sandy loam & river-bed alluvial soils; dry hot sunny ripening weather",
        growingDuration: "95 – 105 days",
        characteristics: "Round slightly flattened fruits with green juicy sweet pulp (TSS 12–14%) and distinct netting",
        growingConditions: "Sow in raised channels/pits; withhold irrigation 4–5 days before full-slip harvest for sweetness",
        agmarknetCommodity: "Karbuja(Musk Melon)"
    },
    {
        id: "fruit-papaya-co7",
        seedName: "Fruit Seeds — Papaya",
        variety: "CO 7 (Gynodioecious)",
        cropType: "Fruits",
        season: "Spring & Post-Monsoon Planting",
        soilAndClimate: "Deep fertile red/alluvial loam with strict drainage (22°C – 34°C); frost sensitive",
        growingDuration: "9 – 10 months to first harvest",
        characteristics: "TNAU gynodioecious cultivar bearing oblong deep orange-red firm flesh fruits (~1.5–1.8 kg) high in papain",
        growingConditions: "Raise healthy pro-tray seedlings for 45 days; apply balanced boron and organic mulch",
        agmarknetCommodity: "Papaya"
    },
    {
        id: "fruit-pomegranate-bhagwa",
        seedName: "Fruit Planting Stock — Pomegranate",
        variety: "Bhagwa (Kesar Reference)",
        cropType: "Fruits",
        season: "Monsoon & Spring Planting",
        soilAndClimate: "Semi-arid light loam to medium black well-drained soils; hot dry fruiting season",
        growingDuration: "18 – 24 months to first commercial bahar crop",
        characteristics: "Glossy saffron-red export-grade arils with soft seeds; commercially raised via certified disease-free air-layered/tissue saplings",
        growingConditions: "Drip irrigation with bahar regulation and strict bacterial blight orchard sanitation",
        agmarknetCommodity: "Pomegranate"
    },
    {
        id: "bajra-ictp8203",
        seedName: "Bajra Seeds (Pearl Millet — Dhanshakti)",
        variety: "ICTP 8203 Fe (Dhanshakti)",
        cropType: "Bajra",
        season: "Kharif & Summer",
        soilAndClimate: "Light sandy loam to medium black dryland soils; drought-hardy warm climate",
        growingDuration: "70 – 75 days",
        characteristics: "Biofortified high-iron, high-zinc open-pollinated pearl millet variety with bold grey grains and downy mildew tolerance",
        growingConditions: "Sowing at 45 x 12 cm spacing; ideal for rainfed dryland moisture conservation",
        agmarknetCommodity: "Bajra(Pearl Millet/Cumbu)"
    },
    {
        id: "barley-rd2552",
        seedName: "Barley Seeds (Jau)",
        variety: "RD 2552",
        cropType: "Barley",
        season: "Rabi (November – March)",
        soilAndClimate: "Sandy loam to moderate saline/alkaline soils; cool dry winter weather",
        growingDuration: "125 – 135 days",
        characteristics: "Six-row high-yielding dual-purpose feed and malt barley tolerant to yellow rust and moderate soil salinity",
        growingConditions: "Requires 2–3 protective irrigations; ideal for moisture-limited Rabi pockets",
        agmarknetCommodity: "Barley (Jau)"
    },
    {
        id: "barley-dwrb101",
        seedName: "Barley Seeds (Malt Barley)",
        variety: "DWRB 101 / BH 946",
        cropType: "Barley",
        season: "Rabi (November – March)",
        soilAndClimate: "Well-drained loamy soils under timely sown irrigated Rabi conditions",
        growingDuration: "130 – 140 days",
        characteristics: "Two-row / plump grain malt-grade barley with strong straw and resistance to stripe rust",
        growingConditions: "Line sowing at 20–22.5 cm spacing; avoid excessive nitrogen to maintain bold low-protein malt grains",
        agmarknetCommodity: "Barley (Jau)"
    },
    {
        id: "pulses-moong-ipm23",
        seedName: "Pulses Seeds — Green Gram (Moong)",
        variety: "IPM 2-3 (Star)",
        cropType: "Pulses",
        season: "Kharif & Spring/Summer",
        soilAndClimate: "Well-drained loamy and sandy loam soils; warm humid climate",
        growingDuration: "60 – 68 days",
        characteristics: "Uniform podding high-yielding variety resistant to Mungbean Yellow Mosaic Virus (MYMV)",
        growingConditions: "Seed treatment with Rhizobium and Trichoderma prior to sowing",
        agmarknetCommodity: "Green Gram (Moong)(Whole)"
    },
    {
        id: "pulses-urad-vbn8",
        seedName: "Pulses Seeds — Black Gram (Urad)",
        variety: "VBN 8 / LBG 752",
        cropType: "Pulses",
        season: "Kharif, Rabi & Rice-Fallow",
        soilAndClimate: "Black cotton and rice-fallow clay loam soils with residual moisture",
        growingDuration: "70 – 75 days",
        characteristics: "Synchronous maturity black gram resistant to YMV and powdery mildew",
        growingConditions: "Foliar spray of 2% DAP at flowering and 15 days later boosts pod retention",
        agmarknetCommodity: "Black Gram (Urd Beans)(Whole)"
    },
    {
        id: "pulses-tur-ts3r",
        seedName: "Pulses Seeds — Red Gram (Tur / Arhar)",
        variety: "TS 3R / BSMR 736",
        cropType: "Pulses",
        season: "Kharif (June – December)",
        soilAndClimate: "Deep well-drained black and red loam soils",
        growingDuration: "150 – 160 days",
        characteristics: "Bold seeded wilt- and sterility-mosaic tolerant pigeonpea suited to Karnataka & Deccan belts",
        growingConditions: "Wide spacing (90 x 30 cm); nipping terminal bud at 45–50 DAS increases pod-bearing branches",
        agmarknetCommodity: "Arhar (Tur/Red Gram)(Whole)"
    },
    {
        id: "pulses-gram-jaki9218",
        seedName: "Pulses Seeds — Bengal Gram (Chickpea)",
        variety: "JAKI 9218",
        cropType: "Pulses",
        season: "Rabi (October – February)",
        soilAndClimate: "Medium to deep black soils under conserved moisture or protective irrigation",
        growingDuration: "100 – 110 days",
        characteristics: "Bold-seeded Desi chickpea variety resistant to vascular wilt and dry root rot",
        growingConditions: "Avoid excessive winter waterlogging; one protective irrigation at pre-podding raises yield",
        agmarknetCommodity: "Bengal Gram(Gram)(Whole)"
    },
    {
        id: "pulses-fieldpea-rachna",
        seedName: "Pulses Seeds — Field Pea (Matar)",
        variety: "Rachna / HFP 4",
        cropType: "Pulses",
        season: "Rabi (October – March)",
        soilAndClimate: "Well-drained loamy to clay loam soils; cool temperate winter season (10°C – 22°C)",
        growingDuration: "110 – 125 days",
        characteristics: "Powdery-mildew resistant tall/tendril white dry pea suitable for rainfed and irrigated Rabi pockets",
        growingConditions: "Seed inoculation with Rhizobium leguminosarum; 1–2 irrigations at pre-flowering and pod filling",
        agmarknetCommodity: "Peas Wet"
    },
    {
        id: "pulses-fieldpea-ipf519",
        seedName: "Pulses Seeds — Field Pea (Dwarf)",
        variety: "Aman (IPF 5-19)",
        cropType: "Pulses",
        season: "Rabi (November – March)",
        soilAndClimate: "Fertile alluvial and loam soils with neutral pH (6.5 – 7.5)",
        growingDuration: "105 – 115 days",
        characteristics: "Leaf-less non-lodging plant architecture tolerant to powdery mildew and rust",
        growingConditions: "Line sowing at 30 x 10 cm spacing; suitable for high-density uniform dry grain harvest",
        agmarknetCommodity: "Peas Wet"
    },
    {
        id: "oilseed-sesame-gt10",
        seedName: "Sesame Seeds (Black Til)",
        variety: "GT 10 (Gujarat Til 10)",
        cropType: "Sesame",
        season: "Kharif & Semi-Rabi",
        soilAndClimate: "Well-drained sandy loam to medium black soils",
        growingDuration: "90 – 95 days",
        characteristics: "Black-seeded high oil (~49%) cultivar valued for medicinal & culinary sesame oil extraction",
        growingConditions: "Pre-monsoon shallow sowing; strict drainage to prevent charcoal rot",
        agmarknetCommodity: "Sesamum(Sesame,Gingelly,Til)"
    },
    {
        id: "oilseed-mustard-rh749",
        seedName: "Mustard Seeds (Indian Mustard)",
        variety: "RH 749",
        cropType: "Mustard",
        season: "Rabi (October – February)",
        soilAndClimate: "Sandy loam to loam soils with 2–3 winter irrigations",
        growingDuration: "140 – 148 days",
        characteristics: "High-yielding long main-shoot cultivar with bold seeds and ~40% oil content",
        growingConditions: "Thin plants to 15 cm spacing at 15–20 DAS; timely sulphur nutrition improves oil yield",
        agmarknetCommodity: "Mustard"
    },
    {
        id: "oilseed-castor-dch177",
        seedName: "Castor Seeds (Arandi)",
        variety: "DCH 177 (Deepak Hybrid)",
        cropType: "Castor",
        season: "Kharif & Rabi",
        soilAndClimate: "Deep red sandy loam and rainfed light soils; warm frost-free climate",
        growingDuration: "130 – 150 days (multi-picking)",
        characteristics: "High-yielding wilt-resistant hybrid castor with ~49% non-edible industrial/lubricant oil content",
        growingConditions: "Wide spacing (90 x 60 cm); monitor capsule borer and Botrytis grey mold during humid spells",
        agmarknetCommodity: "Castor Seed"
    },
    {
        id: "oilseed-castor-tmv5",
        seedName: "Castor Seeds (Varietal)",
        variety: "TMV 5 / GCH 7",
        cropType: "Castor",
        season: "Kharif",
        soilAndClimate: "Dryland sandy loam to black soils tolerant to prolonged moisture stress",
        growingDuration: "120 – 145 days",
        characteristics: "Hardy dryland castor cultivar suited for marginal rainfed uplands and border cropping",
        growingConditions: "Deep pre-monsoon ploughing conserves rainfall; harvest spikes sequentially when capsules turn brown",
        agmarknetCommodity: "Castor Seed"
    },
    {
        id: "comm-sugarcane-co0238",
        seedName: "Sugarcane Planting Setts",
        variety: "Co 0238 (Karan 4)",
        cropType: "Sugarcane",
        season: "Spring & Autumn Planting",
        soilAndClimate: "Fertile alluvial and deep loamy irrigated soils",
        growingDuration: "11 – 12 months",
        characteristics: "Early high-sugar variety (~12% pol recovery) with tall thick greenish-yellow canes; propagate only via tested disease-free setts",
        growingConditions: "Moist hot-air / aerated steam sett treatment recommended to keep planting material free of red rot",
        agmarknetCommodity: "Sugarcane"
    },
    {
        id: "comm-tobacco-kanchan",
        seedName: "Tobacco Seeds",
        variety: "Kanchan (FCV Reference)",
        cropType: "Tobacco",
        season: "Rabi / Post-Monsoon",
        soilAndClimate: "Well-drained light red sandy soils (Northern Light Soils belt) low in chloride",
        growingDuration: "120 – 140 days after transplanting",
        characteristics: "Flue-cured Virginia cultivar prized for golden lemon leaf curing quality and high aroma grade",
        growingConditions: "Raised nursery seedbeds with shade netting; potassium supplied via Sulphate of Potash (SOP), never MOP",
        agmarknetCommodity: "Tobacco"
    },
    {
        id: "comm-jute-jro524",
        seedName: "Jute Seeds (Tossa Jute — Navin)",
        variety: "JRO 524 (Navin)",
        cropType: "Jute",
        season: "Pre-Kharif / Summer (March – August)",
        soilAndClimate: "Deep alluvial loamy floodplains with warm humid climate and high rainfall",
        growingDuration: "110 – 125 days to fiber harvest",
        characteristics: "Premier high-quality Tossa jute (Corchorus olitorius) resistant to premature flowering and tolerant to drought/waterlogging",
        growingConditions: "Broadcast or line sow at 25 x 5 cm spacing; harvest at small-pod stage for fine golden retting fiber",
        agmarknetCommodity: "Jute"
    },
    {
        id: "comm-jute-jro204",
        seedName: "Jute Seeds (Tossa Jute — Suren)",
        variety: "JRO 204 (Suren)",
        cropType: "Jute",
        season: "Pre-Kharif (March – July)",
        soilAndClimate: "Fertile alluvial sandy loam to clay loam belts",
        growingDuration: "110 – 120 days",
        characteristics: "Lodging-resistant Tossa jute delivering tall uniform stems and fine high-tenacity bast fiber",
        growingConditions: "Maintain weed-free crop for first 35 days; ret bundles cleanly in slow-flowing clear water",
        agmarknetCommodity: "Jute"
    },
    {
        id: "veg-chilli-byadgidabbi",
        seedName: "Vegetable Seeds — Chilli (Byadgi)",
        variety: "Byadgi Dabbi / Kaddi",
        cropType: "Vegetables",
        season: "Kharif & Rabi",
        soilAndClimate: "Deep black cotton and fertile red loam soils (Deccan & Karnataka plateau)",
        growingDuration: "150 – 170 days",
        characteristics: "GI-tagged wrinkled deep-crimson low-pungency chilli prized for natural oleoresin colour and rich aroma",
        growingConditions: "Grow raised nursery seedlings (40 days); alternate-furrow or drip irrigation reduces wilt and thrips",
        agmarknetCommodity: "Dry Chillies"
    },
    {
        id: "veg-brinjal-pusapurple",
        seedName: "Vegetable Seeds — Brinjal",
        variety: "Pusa Purple Long",
        cropType: "Vegetables",
        season: "Spring, Kharif & Rabi",
        soilAndClimate: "Rich loamy well-drained soils (pH 6.0 – 6.8)",
        growingDuration: "120 – 130 days (harvest from 60 DAT)",
        characteristics: "Extra-early semi-erect brinjal producing slender glossy purple fruits in 25–30 cm tender lengths",
        growingConditions: "Transplant seedlings at 60 x 45 cm spacing with regular light earthing-up",
        agmarknetCommodity: "Brinjal"
    },
    {
        id: "veg-onion-bhimasuper",
        seedName: "Vegetable Seeds — Onion",
        variety: "Bhima Super (Red Onion)",
        cropType: "Vegetables",
        season: "Kharif & Late Kharif",
        soilAndClimate: "Friable loam to sandy loam soils with uniform drainage",
        growingDuration: "105 – 115 days after transplanting",
        characteristics: "Atractive round medium-sized red onion bulbs with minimal bolting and fewer doubles",
        growingConditions: "Narrow-bed furrow irrigation or drip fertigation prevents purple blotch & collar rot",
        agmarknetCommodity: "Onion"
    },
    {
        id: "veg-cabbage-pusamukta",
        seedName: "Vegetable Seeds — Cabbage",
        variety: "Pusa Mukta (Sel-8)",
        cropType: "Vegetables",
        season: "Rabi (Cool Season)",
        soilAndClimate: "Organic-rich sandy loam soils; cool temperate growth (14°C – 22°C)",
        growingDuration: "70 – 75 days after transplanting",
        characteristics: "Flat-round medium heads (~1.5 kg) carrying strong field resistance against black rot",
        growingConditions: "Avoid moisture stress during head-filling to prevent splitting",
        agmarknetCommodity: "Cabbage"
    },
    {
        id: "veg-okra-parbhanikranti",
        seedName: "Vegetable Seeds — Okra (Bhindi)",
        variety: "Parbhani Kranti",
        cropType: "Vegetables",
        season: "Kharif & Summer",
        soilAndClimate: "Well-drained loamy soils; warm sunny weather",
        growingDuration: "95 – 105 days",
        characteristics: "YVMV-tolerant smooth dark-green five-angled tender pods suited for continuous fresh market picking",
        growingConditions: "Row spacing 45 x 20 cm in summer; harvest every alternate day before pods turn fibrous",
        agmarknetCommodity: "Bhindi(Ladies Finger)"
    },
    {
        id: "veg-cucumber-swarnaageti",
        seedName: "Vegetable Seeds — Cucumber (Kheera)",
        variety: "Swarna Ageti",
        cropType: "Vegetables",
        season: "Spring, Summer & Kharif",
        soilAndClimate: "Warm sandy loam to river-bed soils rich in organic manure",
        growingDuration: "50 – 55 days (first picking ~45 DAS)",
        characteristics: "Early crispy medium-green cylindrical fruits free of bitterness and good market shelf appeal",
        growingConditions: "Provide vertical bamboo/nylon trellis support to boost fruit uniformity and reduce soil rot",
        agmarknetCommodity: "Cucumbar(Kheera)"
    },
    {
        id: "veg-potato-kufrijyoti",
        seedName: "Vegetable Seed Tubers — Potato",
        variety: "Kufri Jyoti",
        cropType: "Vegetables",
        season: "Rabi & Hill Summer",
        soilAndClimate: "Loose well-drained sandy loam to loamy soils (pH 5.5 – 6.8); cool tuberization (15°C – 20°C)",
        growingDuration: "95 – 110 days",
        characteristics: "Wide-adaptability oval white-flesh table and chipping potato with moderate late-blight resistance",
        growingConditions: "Use certified 30–50 g sprouted whole seed tubers; earth up ridges at 30 DAS to prevent greening",
        agmarknetCommodity: "Potato"
    },
    {
        id: "veg-potato-kufribahar",
        seedName: "Vegetable Seed Tubers — Potato",
        variety: "Kufri Bahar (3797)",
        cropType: "Vegetables",
        season: "Rabi (October – February)",
        soilAndClimate: "Deep fertile alluvial sandy loam soils with assured winter irrigation",
        growingDuration: "95 – 105 days",
        characteristics: "Popular medium-maturing North Indian cultivar producing uniform round-oval floury white tubers",
        growingConditions: "Cut irrigation 10–12 days before dehaulming to toughen skin for safe storage",
        agmarknetCommodity: "Potato"
    },
    {
        id: "veg-bittergourd-arkaharit",
        seedName: "Vegetable Seeds — Bitter Gourd (Karela)",
        variety: "Arka Harit / CO-1",
        cropType: "Vegetables",
        season: "Kharif & Summer",
        soilAndClimate: "Well-drained fertile sandy loam soils rich in compost (24°C – 32°C)",
        growingDuration: "90 – 105 days (first harvest ~55 DAS)",
        characteristics: "Attractive spindle-shaped glossy green fruits with moderate bitterness and few bold seeds",
        growingConditions: "Pandal / trellis training with neem-oil IPM against fruit fly and powdery mildew",
        agmarknetCommodity: "Bitter Gourd"
    },
    {
        id: "veg-bittergourd-pusadomausami",
        seedName: "Vegetable Seeds — Bitter Gourd",
        variety: "Pusa Do Mausami",
        cropType: "Vegetables",
        season: "Spring-Summer & Kharif",
        soilAndClimate: "Sandy loam to alluvial well-drained garden soils",
        growingDuration: "95 – 110 days",
        characteristics: "Club-shaped dark green continuous-ridged fruits yielding reliably across both warm seasons",
        growingConditions: "Soak seeds 24 hours before sowing in pits at 1.5 x 0.6 m spacing",
        agmarknetCommodity: "Bitter Gourd"
    },
    {
        id: "veg-bottlegourd-pusanaveen",
        seedName: "Vegetable Seeds — Bottle Gourd (Lauki)",
        variety: "Pusa Naveen",
        cropType: "Vegetables",
        season: "Kharif & Spring-Summer",
        soilAndClimate: "Deep fertile well-drained loamy soils; warm sunny climate",
        growingDuration: "85 – 100 days (first picking ~55 DAS)",
        characteristics: "High-yielding uniform straight cylindrical pale-green fruits (~850 g) with tender white flesh",
        growingConditions: "Irrigate every 5–7 days in summer; harvest young tender fruits prior to seed hardening",
        agmarknetCommodity: "Bottle Gourd"
    },
    {
        id: "veg-bottlegourd-arkabahar",
        seedName: "Vegetable Seeds — Bottle Gourd",
        variety: "Arka Bahar",
        cropType: "Vegetables",
        season: "Kharif & Rabi-Summer",
        soilAndClimate: "Well-drained red sandy loam to alluvial soils",
        growingDuration: "90 – 105 days",
        characteristics: "Medium-long straight light-green non-necked cylindrical gourds free from crooked bottlenecks",
        growingConditions: "Pandal support prevents ground scarring and maximizes straight cylindrical quality",
        agmarknetCommodity: "Bottle Gourd"
    },
    {
        id: "veg-pumpkin-arkasuryamukhi",
        seedName: "Vegetable Seeds — Pumpkin (Kaddu)",
        variety: "Arka Suryamukhi / Pusa Vishwas",
        cropType: "Vegetables",
        season: "Kharif & Summer",
        soilAndClimate: "Deep sandy loam rich in organic manure; warm frost-free climate",
        growingDuration: "95 – 110 days",
        characteristics: "Round flat-ribbed golden-orange flesh fruits with excellent storability and fruit-fly resistance",
        growingConditions: "Vine pit spacing 2.5 x 1.0 m; reduce irrigation once rinds harden before storage",
        agmarknetCommodity: "Pumpkin"
    },
    {
        id: "fruit-watermelon-sugarbaby",
        seedName: "Fruit Seeds — Watermelon",
        variety: "Sugar Baby",
        cropType: "Fruits",
        season: "Summer (January – April)",
        soilAndClimate: "Sandy loam and river-bed soils under warm dry sunshine",
        growingDuration: "85 – 95 days",
        characteristics: "Small-medium round dark bluish-green rind fruits (~3–5 kg) with bright sweet deep-red crisp flesh",
        growingConditions: "Silver-black plastic mulch with drip irrigation boosts earliness and sugar Brix",
        agmarknetCommodity: "Water Melon"
    },
    {
        id: "fruit-muskmelon-arkajeet",
        seedName: "Fruit Seeds — Muskmelon",
        variety: "Arka Jeet",
        cropType: "Fruits",
        season: "Summer (January – April)",
        soilAndClimate: "Dry warm sunny sandy loam soils",
        growingDuration: "85 – 95 days",
        characteristics: "Small flat orange-skinned fruits with ultra-sweet aromatic white crisp pulp (14%–16% TSS)",
        growingConditions: "Controlled drip irrigation; stop watering 5 days prior to picking for peak sweetness",
        agmarknetCommodity: "Karbuja(Musk Melon)"
    },
    {
        id: "fruit-mango-alphonso",
        seedName: "Fruit Nursery Grafts — Mango",
        variety: "Alphonso (Hapoos Softwood Graft)",
        cropType: "Fruits",
        season: "Monsoon Planting (June – September)",
        soilAndClimate: "Deep well-drained lateritic and red loamy soils (never waterlogged clay)",
        growingDuration: "3 – 4 years from graft planting to commercial bearing",
        characteristics: "Premier export-grade saffron-pulp aromatic mango propagated clonally via stone/softwood grafts",
        growingConditions: "Dig 1 x 1 x 1 m pits enriched with FYM + SSP before monsoon; keep graft union 15 cm above ground",
        agmarknetCommodity: "Mango"
    },
    {
        id: "fruit-mango-banganapalli",
        seedName: "Fruit Nursery Grafts — Mango",
        variety: "Banganapalli / Kesar Graft",
        cropType: "Fruits",
        season: "Monsoon & Post-Monsoon Planting",
        soilAndClimate: "Red sandy loam to medium alluvial well-drained orchard soils",
        growingDuration: "3 – 4 years to regular commercial harvest",
        characteristics: "Heavy-bearing fibreless golden table cultivar valued for transport durability and regular fruiting",
        growingConditions: "High-density spacing (5 x 5 m) or traditional (10 x 10 m) with drip basin fertigation",
        agmarknetCommodity: "Mango"
    },
    {
        id: "fruit-banana-grandnaine",
        seedName: "Fruit Planting Material — Banana",
        variety: "Grand Naine (G-9 Tissue Culture)",
        cropType: "Fruits",
        season: "Year-round (June – September preferred)",
        soilAndClimate: "Deep fertile well-drained clay loam soils rich in organic carbon (pH 6.0 – 7.5)",
        growingDuration: "11 – 12 months to bunch harvest",
        characteristics: "Virus-free uniform tissue culture Cavendish cultivar yielding heavy cylindrical 25–30 kg export bunches",
        growingConditions: "Drip fertigation (high K during bunch shooting) + propping poles and bunch sleeves",
        agmarknetCommodity: "Banana"
    },
    {
        id: "fruit-banana-yelakki",
        seedName: "Fruit Planting Material — Banana",
        variety: "Yelakki Bale (Ney Poovan)",
        cropType: "Fruits",
        season: "Monsoon & Spring",
        soilAndClimate: "Loamy & black well-drained Karnataka/South Indian garden soils",
        growingDuration: "12 – 13 months to harvest",
        characteristics: "Slender aromatic tiny sweet table banana prized across Karnataka & southern markets; raised via suckers or TC",
        growingConditions: "Select healthy sword suckers or certified TC plants; desucker cleanly leaving 1 follower",
        agmarknetCommodity: "Banana"
    },
    {
        id: "fruit-guava-lucknow49",
        seedName: "Fruit Nursery Layers — Guava",
        variety: "Lucknow 49 (Sardar)",
        cropType: "Fruits",
        season: "Monsoon & Spring Orchard Planting",
        soilAndClimate: "Hardiest adaptable orchard crop thriving across sandy loam to medium black soils",
        growingDuration: "2 – 3 years from air-layering/graft to full bearing",
        characteristics: "Heavy-bearing crisp sweet creamy-white pulp cultivar rich in Vitamin C; Mrig & Ambe bahar responsive",
        growingConditions: "Prune shoots at 50% back-cut in April–May for lush Mrig winter fruit quality",
        agmarknetCommodity: "Guava"
    },
    {
        id: "fruit-guava-arkamridula",
        seedName: "Fruit Nursery Layers — Guava",
        variety: "Arka Mridula / Allahabad Safeda",
        cropType: "Fruits",
        season: "Monsoon Planting (July – September)",
        soilAndClimate: "Well-drained loamy soils; frost-free subtropical/tropical belts",
        growingDuration: "2 – 3 years to bearing",
        characteristics: "Semi-dwarf soft-seeded white-flesh dessert guava suited to meadow/high-density orchards",
        growingConditions: "Mulch tree basins and balance Zn+B foliar nutrition for crack-free smooth fruits",
        agmarknetCommodity: "Guava"
    }
];

/**
 * Verified published Indian seed price reference lists (never random, never wholesale grain mandi rates).
 * Indexed by exact seed id or cropType; varieties not covered by an explicit published list remain Unavailable.
 */
export const PUBLISHED_SEED_PRICE_LIST = {
    "paddy-bpt5204": {
        estimatedPriceDisplay: "₹40 – ₹65 / kg (5 kg pack: ₹245 – ₹270 | 25–30 kg bag: ₹1,260 – ₹1,980)",
        minPerKg: 40,
        maxPerKg: 65,
        priceUnit: "per kg / packet",
        packetSize: "5 kg pack / 25–30 kg bag",
        supplierOrReference: "National Seeds Corporation (NSC ONDC/Mystore) & TNAU Seed Centre Price Framework",
        publicationDate: "2025–2026 Crop Season"
    },
    "paddy-mtu1010": {
        estimatedPriceDisplay: "₹33 – ₹55 / kg (5 kg pack: ₹245 – ₹270 | 25–30 kg bag: ₹1,260 – ₹1,980)",
        minPerKg: 33,
        maxPerKg: 55,
        priceUnit: "per kg / packet",
        packetSize: "5 kg pack / 25–30 kg bag",
        supplierOrReference: "National Seeds Corporation (NSC ONDC/Mystore) & TNAU/TANSEDA Seed Price Framework",
        publicationDate: "2025–2026 Crop Season"
    },
    "maize-ganga11": {
        estimatedPriceDisplay: "₹80 – ₹160 / kg (Certified Hybrid Maize)",
        minPerKg: 80,
        maxPerKg: 160,
        priceUnit: "per kg / bag",
        packetSize: "4 kg / 5 kg bag",
        supplierOrReference: "National Seeds Corporation (NSC) & State Seed Corporation Hybrid Maize Benchmarks",
        publicationDate: "2025–2026 Crop Season"
    },
    "maize-dhm117": {
        estimatedPriceDisplay: "₹80 – ₹160 / kg (Certified Hybrid Maize)",
        minPerKg: 80,
        maxPerKg: 160,
        priceUnit: "per kg / bag",
        packetSize: "4 kg / 5 kg bag",
        supplierOrReference: "National Seeds Corporation (NSC) & State Seed Corporation Hybrid Maize Benchmarks",
        publicationDate: "2025–2026 Crop Season"
    },
    "wheat-hd2967": {
        estimatedPriceDisplay: "₹35 – ₹65 / kg (5 kg: ₹500 | 10 kg: ₹650 – ₹980 | 20 kg: ₹1,100 | 40 kg: ₹2,100 – ₹2,600)",
        minPerKg: 35,
        maxPerKg: 65,
        priceUnit: "per kg / bag",
        packetSize: "5 kg / 10 kg / 20 kg / 40 kg bag",
        supplierOrReference: "National Seeds Corporation (NSC ONDC/Mystore) Wheat Seed Listings",
        publicationDate: "2025–2026 Crop Season"
    },
    "wheat-gw322": {
        estimatedPriceDisplay: "₹35 – ₹65 / kg (10 kg pack: ₹650 – ₹980 | 20 kg bag: ₹1,100)",
        minPerKg: 35,
        maxPerKg: 65,
        priceUnit: "per kg / bag",
        packetSize: "10 kg / 20 kg / 40 kg bag",
        supplierOrReference: "National Seeds Corporation (NSC ONDC/Mystore) Wheat Seed Listings",
        publicationDate: "2025–2026 Crop Season"
    },
    "ragi-gpu28": {
        estimatedPriceDisplay: "₹45 – ₹65 / kg (Certified Ragi Seed)",
        minPerKg: 45,
        maxPerKg: 65,
        priceUnit: "per kg",
        packetSize: "2 kg / 5 kg pack",
        supplierOrReference: "Karnataka State Seeds Corporation (KSSC / Raitha Mitra) Certified Seed Reference",
        publicationDate: "2025–2026 Crop Season"
    },
    "ragi-ml365": {
        estimatedPriceDisplay: "₹45 – ₹65 / kg (Certified Ragi Seed)",
        minPerKg: 45,
        maxPerKg: 65,
        priceUnit: "per kg",
        packetSize: "2 kg / 5 kg pack",
        supplierOrReference: "Karnataka State Seeds Corporation (KSSC / Raitha Mitra) Certified Seed Reference",
        publicationDate: "2025–2026 Crop Season"
    },
    "jowar-csh14": {
        estimatedPriceDisplay: "₹50 – ₹55 / kg (Certified grain sorghum rate: ₹52.00 / kg; Foundation: ₹55 / kg)",
        minPerKg: 50,
        maxPerKg: 55,
        priceUnit: "per kg",
        packetSize: "3 kg / 5 kg pack",
        supplierOrReference: "Tamil Nadu Agricultural University (TNAU Seed Centre) Published Seed Price List",
        publicationDate: "2025–2026 (effective through 2026)"
    },
    "jowar-m351": {
        estimatedPriceDisplay: "₹50 – ₹55 / kg (Certified grain sorghum rate: ₹52.00 / kg; TFL: ₹50 / kg)",
        minPerKg: 50,
        maxPerKg: 55,
        priceUnit: "per kg",
        packetSize: "3 kg / 5 kg pack",
        supplierOrReference: "Tamil Nadu Agricultural University (TNAU Seed Centre) Published Seed Price List",
        publicationDate: "2025–2026 (effective through 2026)"
    },
    "groundnut-tmv2": {
        estimatedPriceDisplay: "₹90 – ₹160 / kg (TNAU Certified Pods: ₹90 – ₹110 / kg; commercial corporations up to ₹160 / kg)",
        minPerKg: 90,
        maxPerKg: 160,
        priceUnit: "per kg",
        packetSize: "10 kg / 25 kg bag",
        supplierOrReference: "TNAU Seed Centre & State Seed Corporation Certified Groundnut Rate Reference",
        publicationDate: "2025–2026 Crop Season"
    },
    "groundnut-gpbd4": {
        estimatedPriceDisplay: "₹90 – ₹160 / kg (TNAU Certified Pods: ₹90 – ₹110 / kg; commercial corporations up to ₹160 / kg)",
        minPerKg: 90,
        maxPerKg: 160,
        priceUnit: "per kg",
        packetSize: "10 kg / 25 kg bag",
        supplierOrReference: "TNAU Seed Centre & State Seed Corporation Certified Groundnut Rate Reference",
        publicationDate: "2025–2026 Crop Season"
    },
    "cotton-bg2": {
        estimatedPriceDisplay: "₹901 per packet (BG-II statutory ceiling MSP; BG-I ceiling: ₹635 / packet)",
        minPerPacket: 635,
        maxPerPacket: 901,
        priceUnit: "per 475 g packet",
        packetSize: "475 g packet (incl. 5–10% non-Bt RIB refugia)",
        supplierOrReference: "Ministry of Agriculture & Farmers Welfare (DA&FW) Gazette Notification S.O. 2071(E)",
        publicationDate: "2026-04-23 (cont. from S.O. 1472(E), 2025-03-27)"
    },
    "sunflower-kbsh44": {
        estimatedPriceDisplay: "₹300 – ₹500 / kg (F1 Hybrid Sunflower)",
        minPerKg: 300,
        maxPerKg: 500,
        priceUnit: "per kg",
        packetSize: "1 kg / 2 kg pack",
        supplierOrReference: "TNAU Seed Centre F1 Hybrid Sunflower Seed Price Framework",
        publicationDate: "2025–2026 Crop Season"
    },
    "pulses-tur-icp8863": {
        estimatedPriceDisplay: "₹100 – ₹110 / kg (Certified Red Gram rate: ₹105.00 / kg; Foundation: ₹110 / kg)",
        minPerKg: 100,
        maxPerKg: 110,
        priceUnit: "per kg",
        packetSize: "1 kg / 5 kg pack",
        supplierOrReference: "Tamil Nadu Agricultural University (TNAU Seed Centre) Revised Red Gram Schedule",
        publicationDate: "2025–2026 (revised 2026)"
    },
    "pulses-gram-jg11": {
        estimatedPriceDisplay: "₹80 – ₹163 / kg (Certified Chickpea / Pulses rate)",
        minPerKg: 80,
        maxPerKg: 163,
        priceUnit: "per kg / pack",
        packetSize: "1 kg / 5 kg pack",
        supplierOrReference: "Mahabeej (approx. ₹80 / kg) & National Seeds Corporation (NSC ONDC) Pulses Reference",
        publicationDate: "2025–2026 Crop Season"
    },
    "pulses-moong-pusavishal": {
        estimatedPriceDisplay: "₹80 – ₹163 / kg (Certified Pulses Pack)",
        minPerKg: 80,
        maxPerKg: 163,
        priceUnit: "per kg / pack",
        packetSize: "1 kg / 5 kg pack",
        supplierOrReference: "National Seeds Corporation (NSC ONDC) & State Seed Corporation Pulses Benchmarks",
        publicationDate: "2025–2026 Crop Season"
    },
    "veg-tomato-arkarakshak": {
        estimatedPriceDisplay: "₹40 – ₹90 per small institutional packet (Commercial F1 retail packs: ₹150 – ₹500+)",
        minPerPacket: 40,
        maxPerPacket: 90,
        priceUnit: "per packet",
        packetSize: "10 g – 50 g packet",
        supplierOrReference: "ICAR-IIHR Seed Portal (seed.iihr.res.in) & NSC ONDC Vegetable Seed Reference",
        publicationDate: "2025–2026 Crop Season"
    },
    "veg-onion-arkakalyan": {
        estimatedPriceDisplay: "₹500 – ₹900 / kg (Red / Bellary Onion certified seed rate)",
        minPerKg: 500,
        maxPerKg: 900,
        priceUnit: "per kg / packet",
        packetSize: "500 g / 1 kg / 5 kg pack",
        supplierOrReference: "TNAU Seed Centre & National Seeds Corporation (NSC) Onion Reference",
        publicationDate: "2025–2026 Crop Season"
    },
    "veg-okra-arkaanamika": {
        estimatedPriceDisplay: "₹30 – ₹90 per small institutional packet (Commercial retail packs: ₹150 – ₹500)",
        minPerPacket: 30,
        maxPerPacket: 90,
        priceUnit: "per packet",
        packetSize: "10 g – 100 g packet",
        supplierOrReference: "ICAR-IIHR Seed Portal (seed.iihr.res.in) & NSC ONDC Vegetable Seed Reference",
        publicationDate: "2025–2026 Crop Season"
    },
    "fruit-watermelon-arkamanik": {
        estimatedPriceDisplay: "₹50 – ₹150 per institutional packet (Commercial retail packs: ₹150 – ₹500)",
        minPerPacket: 50,
        maxPerPacket: 150,
        priceUnit: "per packet",
        packetSize: "10 g – 50 g / 10–50 seeds packet",
        supplierOrReference: "ICAR-IIHR Bengaluru Seed Portal (seed.iihr.res.in)",
        publicationDate: "2025–2026 Crop Season"
    },
    "paddy-ir64": {
        estimatedPriceDisplay: "₹35 – ₹60 / kg (5 kg pack: ₹245 – ₹270 | 25–30 kg bag: ₹1,260 – ₹1,850)",
        minPerKg: 35,
        maxPerKg: 60,
        priceUnit: "per kg / packet",
        packetSize: "5 kg pack / 25–30 kg bag",
        supplierOrReference: "National Seeds Corporation (NSC ONDC) & TNAU Paddy Seed Schedule",
        publicationDate: "2025–2026 Crop Season"
    },
    "paddy-rnr15048": {
        estimatedPriceDisplay: "₹40 – ₹65 / kg (Certified Fine Paddy Seed)",
        minPerKg: 40,
        maxPerKg: 65,
        priceUnit: "per kg / bag",
        packetSize: "5 kg / 25 kg bag",
        supplierOrReference: "State Seed Corporations (TSSDC / KSSC) & TNAU Paddy Benchmarks",
        publicationDate: "2025–2026 Crop Season"
    },
    "bajra-hhb67": {
        estimatedPriceDisplay: "₹100 – ₹150 / kg (Certified Hybrid Bajra 1.5–2 kg pack)",
        minPerKg: 100,
        maxPerKg: 150,
        priceUnit: "per kg / pack",
        packetSize: "1.5 kg / 2 kg pack",
        supplierOrReference: "National Seeds Corporation (NSC) & Mahabeej Hybrid Pearl Millet Benchmarks",
        publicationDate: "2025–2026 Crop Season"
    },
    "groundnut-k6": {
        estimatedPriceDisplay: "₹90 – ₹160 / kg (TNAU Certified Pods: ₹90 – ₹110 / kg; state corps up to ₹160 / kg)",
        minPerKg: 90,
        maxPerKg: 160,
        priceUnit: "per kg",
        packetSize: "10 kg / 25 kg bag",
        supplierOrReference: "TNAU Seed Centre & State Seed Corporation Certified Groundnut Rate Reference",
        publicationDate: "2025–2026 Crop Season"
    },
    "sunflower-morden": {
        estimatedPriceDisplay: "₹150 – ₹280 / kg (Open-Pollinated / Varietal Sunflower Seed)",
        minPerKg: 150,
        maxPerKg: 280,
        priceUnit: "per kg",
        packetSize: "2 kg / 5 kg pack",
        supplierOrReference: "National Seeds Corporation (NSC) & State Seed Corporation Varietal Rate Reference",
        publicationDate: "2025–2026 Crop Season"
    },
    "pulses-urad-t9": {
        estimatedPriceDisplay: "₹105 – ₹120 / kg (TNAU Certified: ₹105 / kg; Foundation: ₹120 / kg)",
        minPerKg: 105,
        maxPerKg: 120,
        priceUnit: "per kg",
        packetSize: "1 kg / 5 kg pack",
        supplierOrReference: "Tamil Nadu Agricultural University (TNAU Seed Centre) Published Pulses List",
        publicationDate: "2025–2026 Crop Season"
    },
    "pulses-cowpea-pusakomal": {
        estimatedPriceDisplay: "₹95 – ₹103 / kg (TNAU Certified Cowpea Rate)",
        minPerKg: 95,
        maxPerKg: 103,
        priceUnit: "per kg",
        packetSize: "1 kg / 5 kg pack",
        supplierOrReference: "Tamil Nadu Agricultural University (TNAU Seed Centre) Published Pulses List",
        publicationDate: "2025–2026 Crop Season"
    },
    "pulses-horsegram-phg9": {
        estimatedPriceDisplay: "₹60 – ₹75 / kg (TFL: ₹60 / kg; Certified: ₹68 / kg; Foundation: ₹75 / kg)",
        minPerKg: 60,
        maxPerKg: 75,
        priceUnit: "per kg",
        packetSize: "1 kg / 5 kg pack",
        supplierOrReference: "Tamil Nadu Agricultural University (TNAU Seed Centre) Published Pulses List",
        publicationDate: "2025–2026 Crop Season"
    },
    "oilseed-sesame-tmv7": {
        estimatedPriceDisplay: "₹120 – ₹200 / kg (Certified Sesame Seed Rate)",
        minPerKg: 120,
        maxPerKg: 200,
        priceUnit: "per kg",
        packetSize: "500 g / 1 kg pack",
        supplierOrReference: "TNAU Seed Centre & NSC Certified Oilseed Price Benchmarks",
        publicationDate: "2025–2026 Crop Season"
    },
    "oilseed-soybean-js335": {
        estimatedPriceDisplay: "₹70 – ₹110 / kg (TNAU ₹70–₹80 / kg; Mahabeej/NSC ~₹3,200–₹3,600 per 30 kg bag)",
        minPerKg: 70,
        maxPerKg: 110,
        priceUnit: "per kg / 30 kg bag",
        packetSize: "15 kg / 30 kg bag",
        supplierOrReference: "TNAU Seed Centre, Mahabeej & National Seeds Corporation Soybean Benchmarks",
        publicationDate: "2025–2026 Crop Season"
    },
    "oilseed-soybean-kds726": {
        estimatedPriceDisplay: "₹75 – ₹115 / kg (State Certified Phule Sangam 30 kg bag: ~₹3,200 – ₹3,600)",
        minPerKg: 75,
        maxPerKg: 115,
        priceUnit: "per kg / 30 kg bag",
        packetSize: "15 kg / 30 kg bag",
        supplierOrReference: "Mahabeej & State Seed Corporation Certified Soybean Price Reference",
        publicationDate: "2025–2026 Crop Season"
    },
    "oilseed-mustard-pusabold": {
        estimatedPriceDisplay: "₹120 – ₹200 / kg (NSC 50–100 g packs ₹40–₹65 | 1 kg ₹190–₹200)",
        minPerKg: 120,
        maxPerKg: 200,
        priceUnit: "per kg / packet",
        packetSize: "100 g / 500 g / 1 kg pack",
        supplierOrReference: "National Seeds Corporation (NSC ONDC/Mystore) & State Seed Mustard Benchmarks",
        publicationDate: "2025–2026 Crop Season"
    },
    "veg-tomato-pusaruby": {
        estimatedPriceDisplay: "₹40 – ₹90 per small institutional packet (TFL/Varietal OP seed)",
        minPerPacket: 40,
        maxPerPacket: 90,
        priceUnit: "per packet",
        packetSize: "10 g – 50 g packet",
        supplierOrReference: "NSC ONDC & ICAR-IARI / IIHR Open-Pollinated Vegetable Benchmarks",
        publicationDate: "2025–2026 Crop Season"
    },
    "veg-chilli-pusajwala": {
        estimatedPriceDisplay: "₹500 / kg institutional TFL rate (Small commercial packets priced higher per gram)",
        minPerKg: 500,
        maxPerKg: 500,
        priceUnit: "per kg (bulk TFL) / packet",
        packetSize: "10 g – 100 g packet / 1 kg",
        supplierOrReference: "Tamil Nadu Agricultural University (TNAU Seed Centre) TFL Vegetable Schedule",
        publicationDate: "2025–2026 Crop Season"
    },
    "veg-brinjal-arkakeshav": {
        estimatedPriceDisplay: "₹600 / kg institutional TFL (NSC TFL 100 g packet: ₹90 – ₹140)",
        minPerKg: 600,
        maxPerKg: 600,
        priceUnit: "per kg / 100 g packet",
        packetSize: "10 g – 100 g packet / 1 kg",
        supplierOrReference: "TNAU Seed Centre TFL & NSC Vegetable Seed Rate Schedule",
        publicationDate: "2025–2026 Crop Season"
    },
    "veg-cabbage-goldenacre": {
        estimatedPriceDisplay: "₹5 – ₹20 per small TNAU kitchen-garden packet (Commercial F1 tins higher)",
        minPerPacket: 5,
        maxPerPacket: 20,
        priceUnit: "per packet",
        packetSize: "Small institutional kitchen-garden packet",
        supplierOrReference: "Tamil Nadu Agricultural University (TNAU Seed Centre) Packet Seed Schedule",
        publicationDate: "2025–2026 Crop Season"
    },
    "veg-cauliflower-snowball": {
        estimatedPriceDisplay: "₹5 – ₹20 per small TNAU kitchen-garden packet (Commercial F1 packs higher)",
        minPerPacket: 5,
        maxPerPacket: 20,
        priceUnit: "per packet",
        packetSize: "Small institutional kitchen-garden packet",
        supplierOrReference: "Tamil Nadu Agricultural University (TNAU Seed Centre) Packet Seed Schedule",
        publicationDate: "2025–2026 Crop Season"
    },
    "veg-cucumber-poinsette": {
        estimatedPriceDisplay: "₹900 – ₹1,000 / kg (TNAU TFL / Varietal Seed Rate)",
        minPerKg: 900,
        maxPerKg: 1000,
        priceUnit: "per kg / packet",
        packetSize: "50 g / 100 g / 1 kg pack",
        supplierOrReference: "Tamil Nadu Agricultural University (TNAU Seed Centre) Published TFL List",
        publicationDate: "2025–2026 Crop Season"
    },
    "veg-beans-arkakomal": {
        estimatedPriceDisplay: "₹80 – ₹100 / kg (TNAU Published French Bean Seed Rate)",
        minPerKg: 80,
        maxPerKg: 100,
        priceUnit: "per kg",
        packetSize: "500 g / 1 kg / 5 kg pack",
        supplierOrReference: "Tamil Nadu Agricultural University (TNAU Seed Centre) & IIHR Reference",
        publicationDate: "2025–2026 Crop Season"
    },
    "veg-radish-pusachetki": {
        estimatedPriceDisplay: "₹50 / kg (TNAU TFL Institutional Bulk Rate; retail packets ₹10 – ₹40)",
        minPerKg: 50,
        maxPerKg: 50,
        priceUnit: "per kg / packet",
        packetSize: "100 g / 500 g / 1 kg pack",
        supplierOrReference: "Tamil Nadu Agricultural University (TNAU Seed Centre) Published TFL List",
        publicationDate: "2025–2026 Crop Season"
    },
    "fruit-muskmelon-haramadhu": {
        estimatedPriceDisplay: "₹1,000 / kg institutional TFL rate (Small packets priced per gram)",
        minPerKg: 1000,
        maxPerKg: 1000,
        priceUnit: "per kg / packet",
        packetSize: "10 g – 50 g packet / 1 kg",
        supplierOrReference: "Tamil Nadu Agricultural University (TNAU Seed Centre) Published Fruit Seed List",
        publicationDate: "2025–2026 Crop Season"
    },
    "fruit-papaya-co7": {
        estimatedPriceDisplay: "₹5,000 / kg (CO 3 / CO 7 TNAU rate; CO 1/2/4/5/6: ₹2,000 / kg; small 5–10 g pouches proportionate)",
        minPerKg: 2000,
        maxPerKg: 5000,
        priceUnit: "per kg / pouch",
        packetSize: "5 g / 10 g pouch / 1 kg",
        supplierOrReference: "Tamil Nadu Agricultural University (TNAU Seed Centre) Papaya Rate Schedule",
        publicationDate: "2025–2026 Crop Season"
    },
    "bajra-ictp8203": {
        estimatedPriceDisplay: "₹80 – ₹140 / kg (Open-Pollinated Biofortified Pearl Millet)",
        minPerKg: 80,
        maxPerKg: 140,
        priceUnit: "per kg / pack",
        packetSize: "1.5 kg / 2 kg pack",
        supplierOrReference: "National Seeds Corporation (NSC) & State Seed Corporation Bajra Benchmarks",
        publicationDate: "2025–2026 Crop Season"
    },
    "barley-rd2552": {
        estimatedPriceDisplay: "₹80 – ₹120 / kg (Certified Barley Farm Seed)",
        minPerKg: 80,
        maxPerKg: 120,
        priceUnit: "per kg",
        packetSize: "10 kg / 20 kg / 40 kg bag",
        supplierOrReference: "National Seeds Corporation (NSC) & State Agricultural University Seed Benchmarks",
        publicationDate: "2025–2026 Crop Season"
    },
    "barley-dwrb101": {
        estimatedPriceDisplay: "₹80 – ₹120 / kg (Certified Malt Barley Seed)",
        minPerKg: 80,
        maxPerKg: 120,
        priceUnit: "per kg",
        packetSize: "10 kg / 20 kg / 40 kg bag",
        supplierOrReference: "National Seeds Corporation (NSC) & ICAR-IIWBR Seed Benchmarks",
        publicationDate: "2025–2026 Crop Season"
    },
    "pulses-moong-ipm23": {
        estimatedPriceDisplay: "₹80 – ₹163 / kg (Certified Green Gram Pack)",
        minPerKg: 80,
        maxPerKg: 163,
        priceUnit: "per kg / pack",
        packetSize: "1 kg / 5 kg pack",
        supplierOrReference: "National Seeds Corporation (NSC ONDC) & State Seed Corporation Pulses Benchmarks",
        publicationDate: "2025–2026 Crop Season"
    },
    "pulses-urad-vbn8": {
        estimatedPriceDisplay: "₹105 – ₹120 / kg (TNAU Certified: ₹105 / kg; Foundation: ₹120 / kg)",
        minPerKg: 105,
        maxPerKg: 120,
        priceUnit: "per kg",
        packetSize: "1 kg / 5 kg pack",
        supplierOrReference: "Tamil Nadu Agricultural University (TNAU Seed Centre) Published Pulses List",
        publicationDate: "2025–2026 Crop Season"
    },
    "pulses-tur-ts3r": {
        estimatedPriceDisplay: "₹100 – ₹110 / kg (TNAU Certified Red Gram Rate)",
        minPerKg: 100,
        maxPerKg: 110,
        priceUnit: "per kg",
        packetSize: "1 kg / 5 kg pack",
        supplierOrReference: "TNAU Seed Centre & Karnataka State Seeds Corporation (KSSC) Benchmarks",
        publicationDate: "2025–2026 Crop Season"
    },
    "pulses-gram-jaki9218": {
        estimatedPriceDisplay: "₹80 – ₹163 / kg (Mahabeej ~₹80 / kg; NSC certified packs up to ₹163 / kg)",
        minPerKg: 80,
        maxPerKg: 163,
        priceUnit: "per kg / bag",
        packetSize: "5 kg / 20 kg bag",
        supplierOrReference: "Mahabeej & National Seeds Corporation (NSC ONDC) Chickpea Benchmarks",
        publicationDate: "2025–2026 Crop Season"
    },
    "pulses-fieldpea-rachna": {
        estimatedPriceDisplay: "₹100 – ₹150 / kg (TFL/Certified Field Pea; NSC 30 kg bag proportionate)",
        minPerKg: 100,
        maxPerKg: 150,
        priceUnit: "per kg / bag",
        packetSize: "5 kg / 30 kg bag",
        supplierOrReference: "TNAU Seed Centre & National Seeds Corporation (NSC) Field Pea Reference",
        publicationDate: "2025–2026 Crop Season"
    },
    "pulses-fieldpea-ipf519": {
        estimatedPriceDisplay: "₹100 – ₹130 / kg (Certified Dwarf Field Pea Bag)",
        minPerKg: 100,
        maxPerKg: 130,
        priceUnit: "per kg / bag",
        packetSize: "10 kg / 30 kg bag",
        supplierOrReference: "National Seeds Corporation (NSC) Certified Field Pea Benchmarks",
        publicationDate: "2025–2026 Crop Season"
    },
    "oilseed-sesame-gt10": {
        estimatedPriceDisplay: "₹120 – ₹200 / kg (Certified Black Sesame Seed Rate)",
        minPerKg: 120,
        maxPerKg: 200,
        priceUnit: "per kg",
        packetSize: "500 g / 1 kg pack",
        supplierOrReference: "TNAU Seed Centre & NSC Certified Oilseed Price Benchmarks",
        publicationDate: "2025–2026 Crop Season"
    },
    "oilseed-mustard-rh749": {
        estimatedPriceDisplay: "₹120 – ₹200 / kg (NSC 100 g ₹40–₹65 | 1 kg ₹190–₹200)",
        minPerKg: 120,
        maxPerKg: 200,
        priceUnit: "per kg / packet",
        packetSize: "100 g / 1 kg pack",
        supplierOrReference: "National Seeds Corporation (NSC ONDC) Mustard Seed Benchmarks",
        publicationDate: "2025–2026 Crop Season"
    },
    "oilseed-castor-dch177": {
        estimatedPriceDisplay: "₹300 – ₹320 / kg (F1 Hybrid Castor Seed Rate)",
        minPerKg: 300,
        maxPerKg: 320,
        priceUnit: "per kg",
        packetSize: "1 kg / 2 kg pack",
        supplierOrReference: "Tamil Nadu Agricultural University (TNAU Seed Centre) Castor Price List",
        publicationDate: "2025–2026 Crop Season"
    },
    "oilseed-castor-tmv5": {
        estimatedPriceDisplay: "₹150 – ₹160 / kg (Varietal Castor Seed Rate)",
        minPerKg: 150,
        maxPerKg: 160,
        priceUnit: "per kg",
        packetSize: "2 kg / 5 kg pack",
        supplierOrReference: "Tamil Nadu Agricultural University (TNAU Seed Centre) Castor Price List",
        publicationDate: "2025–2026 Crop Season"
    },
    "comm-jute-jro524": {
        estimatedPriceDisplay: "₹70 – ₹150 / kg (Certified / TFL Tossa Jute Seed; branded high-purity packs ₹200 – ₹450 / kg)",
        minPerKg: 70,
        maxPerKg: 150,
        priceUnit: "per kg",
        packetSize: "1 kg / 2 kg pack",
        supplierOrReference: "ICAR-CRIJAF / State & Seed Corporation Jute Benchmarks",
        publicationDate: "2025–2026 Crop Season"
    },
    "comm-jute-jro204": {
        estimatedPriceDisplay: "₹70 – ₹150 / kg (Certified / TFL Tossa Jute Seed; branded packs higher)",
        minPerKg: 70,
        maxPerKg: 150,
        priceUnit: "per kg",
        packetSize: "1 kg / 2 kg pack",
        supplierOrReference: "ICAR-CRIJAF & Institutional Jute Seed Price Benchmarks",
        publicationDate: "2025–2026 Crop Season"
    },
    "veg-chilli-byadgidabbi": {
        estimatedPriceDisplay: "₹500 / kg institutional TFL reference (Commercial GI Byadgi packets priced per 10 g)",
        minPerKg: 500,
        maxPerKg: 500,
        priceUnit: "per kg / packet",
        packetSize: "10 g / 50 g packet",
        supplierOrReference: "TNAU Seed Centre TFL & State Horticulture Seed Benchmark",
        publicationDate: "2025–2026 Crop Season"
    },
    "veg-brinjal-pusapurple": {
        estimatedPriceDisplay: "₹600 / kg institutional TFL (NSC 100 g packet: ₹90 – ₹140)",
        minPerKg: 600,
        maxPerKg: 600,
        priceUnit: "per kg / packet",
        packetSize: "10 g – 100 g packet",
        supplierOrReference: "TNAU Seed Centre TFL & NSC Vegetable Seed Rate Schedule",
        publicationDate: "2025–2026 Crop Season"
    },
    "veg-onion-bhimasuper": {
        estimatedPriceDisplay: "₹500 – ₹900 / kg (Certified Red Onion Seed)",
        minPerKg: 500,
        maxPerKg: 900,
        priceUnit: "per kg",
        packetSize: "500 g / 1 kg pack",
        supplierOrReference: "TNAU Seed Centre & NSC Onion Benchmarks",
        publicationDate: "2025–2026 Crop Season"
    },
    "veg-cabbage-pusamukta": {
        estimatedPriceDisplay: "₹5 – ₹20 per small TNAU kitchen-garden packet (Commercial packs vary)",
        minPerPacket: 5,
        maxPerPacket: 20,
        priceUnit: "per packet",
        packetSize: "Small kitchen-garden packet",
        supplierOrReference: "TNAU Seed Centre Packet Vegetable Schedule",
        publicationDate: "2025–2026 Crop Season"
    },
    "veg-okra-parbhanikranti": {
        estimatedPriceDisplay: "₹30 – ₹90 per small institutional packet (NSC/IIHR varietal benchmark)",
        minPerPacket: 30,
        maxPerPacket: 90,
        priceUnit: "per packet",
        packetSize: "10 g – 100 g packet",
        supplierOrReference: "ICAR-IIHR & NSC ONDC Vegetable Seed Benchmarks",
        publicationDate: "2025–2026 Crop Season"
    },
    "veg-cucumber-swarnaageti": {
        estimatedPriceDisplay: "₹900 – ₹1,000 / kg (TNAU TFL / Varietal Cucumber Rate)",
        minPerKg: 900,
        maxPerKg: 1000,
        priceUnit: "per kg / packet",
        packetSize: "50 g / 100 g / 1 kg pack",
        supplierOrReference: "TNAU Seed Centre TFL Vegetable List",
        publicationDate: "2025–2026 Crop Season"
    },
    "veg-potato-kufrijyoti": {
        estimatedPriceDisplay: "₹13 – ₹30 / kg (10 kg bag ~₹300 | 50 kg certified tuber bag: ₹1,100 – ₹1,500)",
        minPerKg: 13,
        maxPerKg: 30,
        priceUnit: "per kg / 50 kg bag",
        packetSize: "10 kg / 50 kg mesh bag",
        supplierOrReference: "NSC / State Horticulture & Certified Seed Potato Market Benchmarks",
        publicationDate: "2025–2026 Crop Season"
    },
    "veg-potato-kufribahar": {
        estimatedPriceDisplay: "₹13 – ₹30 / kg (50 kg certified tuber bag: ₹1,100 – ₹1,500)",
        minPerKg: 13,
        maxPerKg: 30,
        priceUnit: "per kg / 50 kg bag",
        packetSize: "10 kg / 50 kg mesh bag",
        supplierOrReference: "NSC & Certified Seed Potato Market Benchmarks",
        publicationDate: "2025–2026 Crop Season"
    },
    "veg-bittergourd-arkaharit": {
        estimatedPriceDisplay: "₹500 – ₹600 / kg (Open-Pollinated/TFL; F1 Hybrids ~₹2,000 / kg)",
        minPerKg: 500,
        maxPerKg: 600,
        priceUnit: "per kg / packet",
        packetSize: "10 g / 50 g / 1 kg pack",
        supplierOrReference: "Tamil Nadu Agricultural University (TNAU Seed Centre) TFL Cucurbit Schedule",
        publicationDate: "2025–2026 Crop Season"
    },
    "veg-bittergourd-pusadomausami": {
        estimatedPriceDisplay: "₹500 – ₹600 / kg (TNAU TFL Varietal Rate; small packs per 10–50 g)",
        minPerKg: 500,
        maxPerKg: 600,
        priceUnit: "per kg / packet",
        packetSize: "10 g / 50 g / 1 kg pack",
        supplierOrReference: "Tamil Nadu Agricultural University (TNAU Seed Centre) TFL Cucurbit Schedule",
        publicationDate: "2025–2026 Crop Season"
    },
    "veg-bottlegourd-pusanaveen": {
        estimatedPriceDisplay: "₹250 – ₹500 / kg (TFL Bottle Gourd Seed Rate)",
        minPerKg: 250,
        maxPerKg: 500,
        priceUnit: "per kg / packet",
        packetSize: "50 g / 100 g / 1 kg pack",
        supplierOrReference: "Tamil Nadu Agricultural University (TNAU Seed Centre) TFL Cucurbit Schedule",
        publicationDate: "2025–2026 Crop Season"
    },
    "veg-bottlegourd-arkabahar": {
        estimatedPriceDisplay: "₹250 – ₹500 / kg (TNAU TFL Bottle Gourd Rate)",
        minPerKg: 250,
        maxPerKg: 500,
        priceUnit: "per kg / packet",
        packetSize: "50 g / 100 g / 1 kg pack",
        supplierOrReference: "Tamil Nadu Agricultural University (TNAU Seed Centre) & ICAR-IIHR Schedule",
        publicationDate: "2025–2026 Crop Season"
    },
    "veg-pumpkin-arkasuryamukhi": {
        estimatedPriceDisplay: "₹500 / kg institutional TFL rate (Small garden pouches proportionately priced)",
        minPerKg: 500,
        maxPerKg: 500,
        priceUnit: "per kg / packet",
        packetSize: "20 g / 100 g / 1 kg pack",
        supplierOrReference: "Tamil Nadu Agricultural University (TNAU Seed Centre) TFL Vegetable Schedule",
        publicationDate: "2025–2026 Crop Season"
    },
    "fruit-watermelon-sugarbaby": {
        estimatedPriceDisplay: "₹50 – ₹150 per institutional packet (Commercial OP/F1 packs vary)",
        minPerPacket: 50,
        maxPerPacket: 150,
        priceUnit: "per packet",
        packetSize: "10 g – 50 g packet",
        supplierOrReference: "ICAR-IIHR Bengaluru & NSC Vegetable/Fruit Seed Benchmarks",
        publicationDate: "2025–2026 Crop Season"
    },
    "fruit-muskmelon-arkajeet": {
        estimatedPriceDisplay: "₹1,000 / kg institutional TFL rate (Small packets ₹50 – ₹150)",
        minPerKg: 1000,
        maxPerKg: 1000,
        priceUnit: "per kg / packet",
        packetSize: "10 g – 50 g packet / 1 kg",
        supplierOrReference: "TNAU Seed Centre & ICAR-IIHR Fruit Seed Schedule",
        publicationDate: "2025–2026 Crop Season"
    },
    "fruit-mango-alphonso": {
        estimatedPriceDisplay: "₹30 per grafted plant (TNAU Nursery counter; Commercial nurseries ₹60 – ₹250+ / graft)",
        minPerPacket: 30,
        maxPerPacket: 250,
        priceUnit: "per nursery graft",
        packetSize: "1 live polybag softwood graft",
        supplierOrReference: "TNAU University Nursery Counter & Accredited Fruit Nursery Benchmarks",
        publicationDate: "2025–2026 Season"
    },
    "fruit-mango-banganapalli": {
        estimatedPriceDisplay: "₹30 per grafted plant (TNAU Nursery counter; Commercial nurseries ₹60 – ₹200+ / graft)",
        minPerPacket: 30,
        maxPerPacket: 200,
        priceUnit: "per nursery graft",
        packetSize: "1 live polybag graft",
        supplierOrReference: "TNAU University Nursery Counter & Accredited Fruit Nursery Benchmarks",
        publicationDate: "2025–2026 Season"
    },
    "fruit-banana-grandnaine": {
        estimatedPriceDisplay: "₹12 – ₹20 per tissue culture plant (Traditional suckers ₹5 – ₹15 / sucker)",
        minPerPacket: 12,
        maxPerPacket: 20,
        priceUnit: "per hardened TC plant",
        packetSize: "Single polybag hardened plantlet",
        supplierOrReference: "DBT-Accredited Tissue Culture Labs & State Horticulture Benchmarks",
        publicationDate: "2025–2026 Season"
    },
    "fruit-banana-yelakki": {
        estimatedPriceDisplay: "₹12 – ₹20 per TC plant / ₹5 – ₹15 per healthy sword sucker",
        minPerPacket: 5,
        maxPerPacket: 20,
        priceUnit: "per plant / sucker",
        packetSize: "Single sucker or TC plantlet",
        supplierOrReference: "State Horticulture Nursery & Tissue Culture Lab Benchmarks",
        publicationDate: "2025–2026 Season"
    },
    "fruit-guava-lucknow49": {
        estimatedPriceDisplay: "₹12 – ₹25 per rooted layer (TNAU counter; Commercial nurseries ₹30 – ₹80 / graft)",
        minPerPacket: 12,
        maxPerPacket: 80,
        priceUnit: "per nursery layer/graft",
        packetSize: "1 live rooted layer / polybag sapling",
        supplierOrReference: "TNAU University Nursery Counter & State Horticulture Benchmarks",
        publicationDate: "2025–2026 Season"
    },
    "fruit-guava-arkamridula": {
        estimatedPriceDisplay: "₹12 – ₹25 per nursery layer (Commercial private nurseries ₹30 – ₹80 / plant)",
        minPerPacket: 12,
        maxPerPacket: 80,
        priceUnit: "per nursery plant",
        packetSize: "1 live air-layer / polybag graft",
        supplierOrReference: "TNAU University Nursery Counter & ICAR-IIHR Accredited Nurseries",
        publicationDate: "2025–2026 Season"
    }
};

const CROP_GROUP_BY_TYPE = {
    Paddy: "Cereals",
    Maize: "Cereals",
    Wheat: "Cereals",
    Ragi: "Cereals",
    Jowar: "Cereals",
    Bajra: "Cereals",
    Barley: "Cereals",
    Pulses: "Pulses",
    Groundnut: "Oilseeds",
    Sunflower: "Oilseeds",
    Sesame: "Oilseeds",
    Soybean: "Oilseeds",
    Mustard: "Oilseeds",
    Castor: "Oilseeds",
    Cotton: "Commercial Crops",
    Sugarcane: "Commercial Crops",
    Tobacco: "Commercial Crops",
    Jute: "Commercial Crops",
    Vegetables: "Vegetables",
    Fruits: "Fruit Crops"
};

const AGRONOMIC_WATER_AND_SEEDRATE = {
    Paddy: {
        waterRequirement: "High water requirement; maintain 2–5 cm shallow standing water or alternate wetting & drying (AWD)",
        seedRatePerAcre: "16–20 kg / acre (transplanting) | 2–2.5 kg / acre (SRI) | 5–6 kg / acre (hybrids)"
    },
    Maize: {
        waterRequirement: "Moderate (500–800 mm); critical stages at knee-high, tasseling, silking & grain filling; avoid waterlogging",
        seedRatePerAcre: "7–8 kg / acre (varieties) | 8–10 kg / acre (hybrids)"
    },
    Wheat: {
        waterRequirement: "Moderate (4–6 irrigations; Crown Root Initiation at 21 DAS, tillering, flowering & milk stages critical)",
        seedRatePerAcre: "40–50 kg / acre (normal line sowing)"
    },
    Ragi: {
        waterRequirement: "Low to moderate rainfed tolerance (500–900 mm); protective irrigation during dry flowering/grain filling",
        seedRatePerAcre: "3–4 kg / acre (line sowing) | 1.5–2 kg / acre (transplanting)"
    },
    Jowar: {
        waterRequirement: "Low to moderate drought tolerance (400–650 mm); thrives on conserved Kharif moisture in Rabi",
        seedRatePerAcre: "Check State Agricultural University / KVK spacing guidelines"
    },
    Bajra: {
        waterRequirement: "Low (350–500 mm); hardy arid/semi-arid crop requiring drainage during monsoon storms",
        seedRatePerAcre: "Check State Agricultural University / KVK spacing guidelines"
    },
    Barley: {
        waterRequirement: "Low to moderate (2–3 protective winter irrigations sufficient in most light soils)",
        seedRatePerAcre: "Check State Agricultural University / KVK spacing guidelines"
    },
    Pulses: {
        waterRequirement: "Low to moderate; light irrigation at branching and pod-filling stages; avoid standing water",
        seedRatePerAcre: "Check State Agricultural University / KVK package for exact pulse species"
    },
    Groundnut: {
        waterRequirement: "Moderate (450–650 mm); critical moisture needed during pegging and pod development",
        seedRatePerAcre: "40–50 kg kernels / acre (80–90 kg pods / acre, bunch) | 35–40 kg kernels / acre (spreading)"
    },
    Soybean: {
        waterRequirement: "Moderate (500–700 mm monsoon crop); drain excess water during vegetative and pod-fill stages",
        seedRatePerAcre: "30–32 kg / acre (normal sowing)"
    },
    Sunflower: {
        waterRequirement: "Moderate (400–550 mm); protective irrigation at star-bud initiation and seed filling crucial",
        seedRatePerAcre: "Check State Agricultural University / KVK hybrid seed rate guidelines"
    },
    Sesame: {
        waterRequirement: "Low to moderate (300–500 mm); highly sensitive to waterlogging",
        seedRatePerAcre: "Check State Agricultural University / KVK seed rate guidelines"
    },
    Mustard: {
        waterRequirement: "Low to moderate (2–3 cool-season irrigations at pre-bloom and siliqua filling)",
        seedRatePerAcre: "Check State Agricultural University / KVK seed rate guidelines"
    },
    Castor: {
        waterRequirement: "Low (rainfed hardy crop); 1–2 supplemental irrigations extend spike harvest",
        seedRatePerAcre: "Check State Agricultural University / KVK spacing guidelines"
    },
    Cotton: {
        waterRequirement: "Moderate (600–800 mm); assured moisture at flowering and boll development; strict drainage in heavy black soil",
        seedRatePerAcre: "0.75–1.0 kg / acre (Hybrids / 475 g packets per spacing) | 5–6 kg / acre (Varieties)"
    },
    Sugarcane: {
        waterRequirement: "High (1,500–2,200 mm annual crop); drip fertigation saves substantial water during formative & grand growth phases",
        seedRatePerAcre: "Propagated via healthy disease-free setts (~14,000–30,000 2-bud setts/acre based on row spacing)"
    },
    Tobacco: {
        waterRequirement: "Low to moderate; controlled furrow/drip irrigation without chloride-rich water",
        seedRatePerAcre: "Nursery raised from minute seed (~11,000–12,000 seeds/g; verify CTRI/regional nursery schedule)"
    },
    Jute: {
        waterRequirement: "Moderate to high pre-monsoon & monsoon moisture; clear standing water required later for retting",
        seedRatePerAcre: "Verify exact ICAR-CRIJAF line-sowing seed rate per region"
    },
    Vegetables: {
        waterRequirement: "Moderate frequent irrigation (drip/furrow) maintaining uniform root-zone moisture without waterlogging",
        seedRatePerAcre: "Varies by vegetable (e.g., Tomato 60–120 g/acre nursery; Big Onion 3.5–4.0 kg/acre; verify KVK chart)"
    },
    Fruits: {
        waterRequirement: "Moderate; drip irrigation recommended; melons require dry weather + reduced water before harvest for sweetness",
        seedRatePerAcre: "Propagated by seeds (melons/papaya) or nursery grafts/TC plants (mango/banana/guava); verify spacing chart"
    }
};

function enrichSeedAgronomicMetadata(seed) {
    const parts = String(seed.soilAndClimate || "").split(";");
    const suitableSoil = String(seed.suitableSoil || parts[0] || seed.soilAndClimate || "").trim();
    const suitableClimate = String(
        seed.suitableClimate ||
            (parts.length > 1 ? parts.slice(1).join(";").trim() : "Adapted to Indian agro-climatic zones for its recommended sowing season")
    ).trim();
    const defaults = AGRONOMIC_WATER_AND_SEEDRATE[seed.cropType] || {
        waterRequirement: "Moderate; ensure timely irrigation during critical growth stages and proper field drainage",
        seedRatePerAcre: "Check State Agricultural University / KVK recommendations"
    };
    let specificRate = seed.seedRatePerAcre || defaults.seedRatePerAcre;
    if (seed.cropType === "Vegetables") {
        const lower = String(seed.seedName || "").toLowerCase();
        if (lower.includes("tomato")) {
            specificRate = "100–120 g / acre (Open-pollinated nursery) | 60–80 g / acre (Hybrids)";
        } else if (lower.includes("onion")) {
            specificRate = "3.5–4.0 kg / acre (Red/Big onion seeds for nursery) | 400 kg / acre (Multiplier onion bulbs)";
        }
    }
    return {
        ...seed,
        cropCategory: seed.cropCategory || CROP_GROUP_BY_TYPE[seed.cropType] || seed.cropType,
        suitableSoil,
        suitableClimate,
        waterRequirement: seed.waterRequirement || defaults.waterRequirement,
        seedRatePerAcre: specificRate,
        agronomicSource:
            seed.agronomicSource ||
            "ICAR Research Institutes & State Agricultural Universities (TNAU / UAS / IARI / IIHR / CRIJAF)"
    };
}

/**
 * Resolves a seed's price fields strictly prioritizing Actual verified dealer prices first,
 * falling back to published institutional Estimated prices, and returning honest unavailable state otherwise.
 */
export function resolveSeedPriceRecord(seed, actualFeedEntry = null, fetchedAtIso = "") {
    const enrichedSeed = enrichSeedAgronomicMetadata(seed);
    if (actualFeedEntry && (typeof actualFeedEntry.pricePerKg === "number" || typeof actualFeedEntry.pricePerBag === "number")) {
        const hasKg = typeof actualFeedEntry.pricePerKg === "number" && Number.isFinite(actualFeedEntry.pricePerKg);
        const hasBag = typeof actualFeedEntry.pricePerBag === "number" && Number.isFinite(actualFeedEntry.pricePerBag);
        const primaryDisplay = hasKg
            ? `₹${actualFeedEntry.pricePerKg.toFixed(2)} / kg`
            : `₹${actualFeedEntry.pricePerBag.toFixed(2)}${actualFeedEntry.bagWeightKg ? ` (${actualFeedEntry.bagWeightKg} kg pack)` : " / packet"}`;
        const secondaryBag = hasBag
            ? `₹${actualFeedEntry.pricePerBag.toFixed(2)}${actualFeedEntry.bagWeightKg ? ` (${actualFeedEntry.bagWeightKg} kg bag)` : " / packet"}`
            : PRICE_UNAVAILABLE_MESSAGE;
        const unit =
            String(actualFeedEntry.priceUnit || "").trim() ||
            (hasKg ? "per kg" : actualFeedEntry.bagWeightKg ? `per ${actualFeedEntry.bagWeightKg} kg bag` : "per packet");
        const packetSize =
            String(actualFeedEntry.packetSize || "").trim() ||
            (actualFeedEntry.bagWeightKg ? `${actualFeedEntry.bagWeightKg} kg bag` : hasKg ? "1 kg / bulk" : "Standard packet");

        return {
            ...enrichedSeed,
            priceType: "Actual",
            priceTypeBadge: "ACTUAL PRICE",
            pricePerKg: hasKg ? actualFeedEntry.pricePerKg : null,
            pricePerBag: hasBag ? actualFeedEntry.pricePerBag : null,
            displayPrice: primaryDisplay,
            pricePerKgDisplay: hasKg ? `₹${actualFeedEntry.pricePerKg.toFixed(2)} / kg` : primaryDisplay,
            pricePerBagDisplay: secondaryBag,
            priceUnit: unit,
            packetSize,
            seller: actualFeedEntry.seller || actualFeedEntry.supplier || "Verified Seed Supplier",
            supplier: actualFeedEntry.supplier || actualFeedEntry.seller || "Verified Seed Supplier",
            marketOrShopName: actualFeedEntry.marketOrShopName || "Verified Dealer Feed",
            priceUpdatedAt: actualFeedEntry.priceUpdatedAt || fetchedAtIso || null,
            priceDateDisplay: actualFeedEntry.priceUpdatedAt || fetchedAtIso || "Live feed timestamp",
            availabilityStatus: actualFeedEntry.availabilityStatus || "Available",
            priceSourceLabel: actualFeedEntry.priceSourceLabel || "Verified Seed Supplier Feed",
            effectiveFilterPricePerKg: hasKg ? actualFeedEntry.pricePerKg : null
        };
    }

    const published = PUBLISHED_SEED_PRICE_LIST[enrichedSeed.id];
    if (published) {
        const midpointPerKg =
            typeof published.minPerKg === "number" && typeof published.maxPerKg === "number"
                ? Math.round(((published.minPerKg + published.maxPerKg) / 2) * 100) / 100
                : null;
        return {
            ...enrichedSeed,
            priceType: "Estimated",
            priceTypeBadge: "ESTIMATED PRICE",
            pricePerKg: null,
            pricePerBag: null,
            estimatedMinPerKg: published.minPerKg ?? null,
            estimatedMaxPerKg: published.maxPerKg ?? null,
            displayPrice: published.estimatedPriceDisplay,
            pricePerKgDisplay: published.estimatedPriceDisplay,
            pricePerBagDisplay: published.packetSize,
            priceUnit: published.priceUnit,
            packetSize: published.packetSize,
            seller: `${published.supplierOrReference} (Indicative Reference)`,
            supplier: published.supplierOrReference,
            marketOrShopName: "Published Institutional Price Reference (Verify local dealer MRP)",
            priceUpdatedAt: null,
            priceDateDisplay: `Published: ${published.publicationDate}`,
            availabilityStatus: "Not Confirmed",
            priceSourceLabel: `${published.supplierOrReference} · ${published.publicationDate}`,
            effectiveFilterPricePerKg: midpointPerKg
        };
    }

    return {
        ...enrichedSeed,
        priceType: "Unavailable",
        priceTypeBadge: "Price Unavailable",
        pricePerKg: null,
        pricePerBag: null,
        displayPrice: PRICE_UNAVAILABLE_MESSAGE,
        pricePerKgDisplay: PRICE_UNAVAILABLE_MESSAGE,
        pricePerBagDisplay: PRICE_UNAVAILABLE_MESSAGE,
        priceUnit: "Not verified",
        packetSize: "Not specified",
        seller: "Not Confirmed – Contact nearby agricultural seed shop",
        supplier: "Not Confirmed – Contact nearby seed dealer",
        marketOrShopName: "Not Confirmed",
        priceUpdatedAt: null,
        priceDateDisplay: "Unavailable",
        availabilityStatus: "Not Confirmed",
        priceSourceLabel: "No verified supplier feed or published price list covers this variety yet",
        effectiveFilterPricePerKg: null
    };
}
