/**
 * Crop-specific agricultural guidance catalogue for SmartNotify Farmer Dashboard (Crop Guidance section).
 * Data is synthesized from ICAR (Indian Council of Agricultural Research) and State Agricultural Universities
 * (TNAU Agritech Portal, UAS Bengaluru, ICAR-IIHR, ICAR-IIMR, ICAR-SBI).
 * Every crop carries distinct crop-dependent water, fertilizer, and harvesting guidance along with explicit
 * Soil Health Card, climate, and varietal disclaimers.
 */

export const CROP_GUIDANCE_SOURCE =
    "ICAR Research Institutes & State Agricultural Universities (TNAU Agritech Portal / UAS / IIHR)";

export const CROP_GUIDANCE_CATALOGUE = [
    {
        id: "cg-paddy",
        cropName: "Paddy (Rice)",
        cropCategory: "Cereals",
        aliases: ["paddy", "rice", "dhan", "sona masoori", "mtu 1010", "bpt 5204"],
        waterRequirements: {
            waterNeeded: "High (~1,100–1,400 mm total seasonal water; depends on soil percolation, puddling & rainfall)",
            wateringFrequency: "Keep shallow standing water continuously or irrigate every 2–4 days under Alternate Wetting & Drying (AWD)",
            growthStageNeeds:
                "More water needed: Transplanting, Active Tillering, Panicle Initiation (PI), and Flowering/Heading (maintain 2–5 cm standing depth). Less water needed: Mid-season drainage at maximum tillering to improve root aeration; drain completely 10–15 days before harvest.",
            bestTimeToWater:
                "Early morning (before 9:00 AM) or controlled canal/pump cycles; avoid midday wind-evaporation surges."
        },
        fertilizerSchedule: {
            suitableFertilizers: "Farm Yard Manure (FYM) / Green Manure, DAP or SSP, Urea (Neem Coated), MOP (Potash), Zinc Sulphate (for Khaira deficiency), Azospirillum & PSB biofertilizers",
            whenToApply:
                "Basal at final puddling; 1st top-dressing at active tillering (~20–25 DAT); 2nd top-dressing at panicle initiation (~40–45 DAT); final K/N split if long-duration (>135 days).",
            frequency: "Basal dose + 2 to 3 split top-dressings depending on variety duration (short vs medium/long)",
            recommendedQuantity:
                "Soil Health Card & varietal dependent. General ICAR/TNAU acre baseline: 1–2 tonnes FYM/vermicompost + ~25–50 kg DAP (or 50–100 kg SSP) + ~15–30 kg MOP + ~10 kg Zinc Sulphate basal; ~40–70 kg Urea split across tillering and panicle initiation (deduct N supplied by DAP)."
        },
        harvestingInfo: {
            maturityDuration: "115 – 150 days (~4 to 5 months), depending on short, medium, or long-duration variety",
            whenReadyToHarvest: "Approximately 30–35 days after full flowering when grain moisture falls around 18%–20% (dry down to <=14% before storage)",
            readinessSigns:
                "About 80%–85% of panicles turn straw-golden yellow; grains in the lower panicle reach hard-dough stage; <4% milky/green grains remain.",
            postHarvestRemoval:
                "Harvest close to ground level by combine or sickle; NEVER burn paddy stubble. Incorporate straw using Happy Seeder / Super Seeder / Rotavator with microbial decomposer (e.g., Pusa Decomposer) or bale straw for fodder/biomass before sowing next Rabi crop."
        }
    },
    {
        id: "cg-wheat",
        cropName: "Wheat",
        cropCategory: "Cereals",
        aliases: ["wheat", "gehun", "hd 2967", "gw 322"],
        waterRequirements: {
            waterNeeded: "Moderate (~400–550 mm across the cool Rabi season; depends on soil texture & winter rains)",
            wateringFrequency: "4 to 6 irrigations spaced ~18–25 days apart on loamy soils",
            growthStageNeeds:
                "Most critical (more water needed): Crown Root Initiation (CRI at 20–25 DAS — missing CRI reduces yield up to 30%–40%), Late Tillering, Jointing/Booting, Flowering, and Milk-Dough grain filling. Stop irrigation at hard-dough physiological maturity.",
            bestTimeToWater:
                "Early morning (before 9:00 AM) under calm winter air; avoid irrigating when strong afternoon winds risk crop lodging."
        },
        fertilizerSchedule: {
            suitableFertilizers: "FYM/Compost, DAP or SSP, MOP (Potash), Neem Coated Urea, Zinc Sulphate (in Zn-deficient soils)",
            whenToApply:
                "Full Phosphorus, Potash & half Nitrogen at sowing (below seed); remaining Nitrogen split at 1st irrigation (CRI ~21–25 DAS) and 2nd irrigation (~40–45 DAS).",
            frequency: "Basal at sowing + 1 to 2 Nitrogen top-dressings matched to early irrigations",
            recommendedQuantity:
                "Verify with Soil Health Card & irrigated vs rainfed status. General ICAR acre baseline: 1–2 tonnes FYM + ~25–50 kg DAP + ~15–25 kg MOP basal; ~45–65 kg Urea split at sowing and first irrigation (CRI)."
        },
        harvestingInfo: {
            maturityDuration: "120 – 145 days (~4 to 5 months)",
            whenReadyToHarvest: "When spikelets turn golden-yellow and grain moisture drops to ~15%–18% (store at <=12% moisture)",
            readinessSigns:
                "Glumes, straw, and earheads turn dry golden-yellow; grains reach hard-dough stage and resist denting by thumbnail.",
            postHarvestRemoval:
                "Harvest with combine harvester or serrated sickle to prevent shattering; collect straw (bhusa) as livestock fodder or chop & incorporate stubbles with rotavator prior to summer moong / Kharif prep."
        }
    },
    {
        id: "cg-maize",
        cropName: "Maize (Corn)",
        cropCategory: "Cereals",
        aliases: ["maize", "corn", "makka", "ganga 11", "dhm 117"],
        waterRequirements: {
            waterNeeded: "Moderate (~500–750 mm; varies by Kharif rain distribution vs Rabi/Summer evaporation)",
            wateringFrequency: "Every 7–12 days during dry Kharif gaps or Rabi/Summer periods (strict ridge-furrow drainage)",
            growthStageNeeds:
                "More water needed: Knee-high stage (25–30 DAS), Tasseling & Silking (45–65 DAS — most moisture-sensitive for pollination), and Grain Filling. Less water needed / sensitive: Avoid waterlogging at seedling emergence; stop watering ~10–12 days before harvest.",
            bestTimeToWater:
                "Early morning along alternate furrows; dry out surface ridges to prevent collar rot."
        },
        fertilizerSchedule: {
            suitableFertilizers: "FYM/Vermicompost, DAP, MOP, Neem Coated Urea, Zinc Sulphate, Azospirillum",
            whenToApply:
                "Full Phosphorus, Potash, Zinc & 25%–33% Nitrogen at sowing; balance Nitrogen at Knee-High (~25–30 DAS) and Pre-Tasseling (~45–50 DAS).",
            frequency: "Basal application + 2 split Nitrogen side-dressings",
            recommendedQuantity:
                "Depends on hybrid vs composite & Soil Health Card. General ICAR/TNAU acre baseline: 1–2 tonnes FYM + ~30–50 kg DAP + ~15–25 kg MOP + ~10 kg Zinc Sulphate basal; ~50–80 kg Urea total across splits (hybrids demand higher split N than composites)."
        },
        harvestingInfo: {
            maturityDuration: "90 – 110 days (~3 to 3.5 months)",
            whenReadyToHarvest: "25–30 days after tasseling when grain moisture drops around 20%–25% for cob harvest",
            readinessSigns:
                "Cob husks dry out turning pale brown/straw-colored; silks dry completely; hard kernels develop a dark black abscission layer at the kernel base.",
            postHarvestRemoval:
                "Hand-pick or combine-shell mature cobs; dry shelled grain cleanly to <=12% moisture. Cut green/dry stover close to ground for cattle silage/fodder or shred stalks into soil with rotavator."
        }
    },
    {
        id: "cg-ragi",
        cropName: "Ragi (Finger Millet)",
        cropCategory: "Cereals",
        aliases: ["ragi", "finger millet", "nachni", "gpu 28", "ml 365"],
        waterRequirements: {
            waterNeeded: "Low to moderate (~450–700 mm; hardy rainfed crop, supplemental irrigation boosts yield significantly)",
            wateringFrequency: "Mainly rainfed in Kharif; under irrigated Rabi/Summer, water every 10–14 days",
            growthStageNeeds:
                "More water needed: Establishment/Transplanting (first 15 days), Active Tillering (~25–30 DAS), and Earhead Emergence / Flowering. Less water needed: Mature grain ripening phase.",
            bestTimeToWater:
                "Early morning (before 9:00 AM) light protective irrigation; ensure ridges/bunds drain excess storm water."
        },
        fertilizerSchedule: {
            suitableFertilizers: "FYM/Compost, DAP or NPK Complex, Urea, MOP, Azospirillum + PSB biofertilizers",
            whenToApply:
                "Organic manure + biofertilizers before sowing/transplanting; full P & K + 50% N as basal; remaining 50% N top-dressed at 25–30 DAS/DAT in moist soil.",
            frequency: "Basal dose + 1 Nitrogen top-dressing (2 splits if irrigated >110 days)",
            recommendedQuantity:
                "Lower rates apply under rainfed dryland soils vs irrigated plots (verify with Soil Health Card). Rainfed baseline ~20–25 kg Urea + ~15–20 kg DAP/acre; irrigated crops receive ~35–45 kg Urea split with basal DAP/MOP."
        },
        harvestingInfo: {
            maturityDuration: "100 – 115 days (~3.5 to 4 months)",
            whenReadyToHarvest: "When earhead fingers turn brown and bottom leaves dry off",
            readinessSigns:
                "Earheads/fingers shift from green to uniform golden-brown; hard round grains cannot be squashed between fingernails.",
            postHarvestRemoval:
                "Because fingers ripen in slightly staggered flushes in some cultivars, harvest mature earheads first (two pickings if needed) or cut at ground level, sun-dry stalks for nutritious cattle ragi straw, and thresh cleanly."
        }
    },
    {
        id: "cg-jowar",
        cropName: "Jowar (Sorghum)",
        cropCategory: "Cereals",
        aliases: ["jowar", "sorghum", "cholam", "m 35-1", "csh 14"],
        waterRequirements: {
            waterNeeded: "Low (~400–600 mm total; grown widely on monsoon or deep Vertisol residual moisture)",
            wateringFrequency: "1 to 3 supplemental protective irrigations if dry spells exceed 20–25 days",
            growthStageNeeds:
                "More water needed: Booting/Pre-flowering and Flowering/Grain Filling stages. Less water needed: Seedling & late ripening stages (highly drought tolerant once established).",
            bestTimeToWater:
                "Early morning light furrow/border irrigation."
        },
        fertilizerSchedule: {
            suitableFertilizers: "FYM, DAP or Urea + SSP, MOP, Azospirillum",
            whenToApply:
                "All P & K + 50% N basal at sowing; remaining 50% N at ~30–35 DAS if soil moisture is available (rainfed black-soil Rabi Jowar applies basal dose deep at sowing).",
            frequency: "1 basal application (rainfed) or Basal + 1 top-dressing (irrigated)",
            recommendedQuantity:
                "Depends strongly on rainfed Rabi vs irrigated hybrid. Verify via Soil Health Card; check local KVK / SAU schedule before top-dressing in dry spells."
        },
        harvestingInfo: {
            maturityDuration: "100 – 125 days (~3.5 to 4 months)",
            whenReadyToHarvest: "When grains become hard and moisture drops below ~20% (~12% for dry grain storage)",
            readinessSigns:
                "Lower leaves turn yellow-brown; panicle grains harden cleanly showing black layer formation at kernel attachment.",
            postHarvestRemoval:
                "Cut panicles or harvest whole plants close to the soil surface with sickle; sun-dry cobs before threshing, and cure stalks as crisp kadbi dry fodder (Note: avoid grazing immature water-stressed green Jowar stubble due to HCN risk)."
        }
    },
    {
        id: "cg-bajra",
        cropName: "Bajra (Pearl Millet)",
        cropCategory: "Cereals",
        aliases: ["bajra", "pearl millet", "cumbu", "sajje", "hhb 67", "dhanshakti"],
        waterRequirements: {
            waterNeeded: "Low (~350–500 mm; India's hardiest warm-season dryland millet)",
            wateringFrequency: "Typically rainfed; irrigate every 12–15 days only in prolonged droughts or summer crops",
            growthStageNeeds:
                "More water needed: Maximum Tillering and Earhead Emergence / Flowering. Less water needed: Never allow standing water (very sensitive to waterlogging); stop watering at grain hardening.",
            bestTimeToWater:
                "Early morning light irrigation; provide open field furrows to drain monsoon storms."
        },
        fertilizerSchedule: {
            suitableFertilizers: "FYM/Compost, Urea, DAP/SSP, Azospirillum",
            whenToApply:
                "Organic manure in pre-sowing ploughing; basal P + 50% N at sowing; remaining 50% N at ~25–30 DAS after weeding if rainfall/moisture permits.",
            frequency: "Basal + 1 top-dressing (~25–30 DAS)",
            recommendedQuantity:
                "Adjust downward on marginal sandy rainfed soils and per Soil Health Card; consult local KVK for hybrid vs composite Nitrogen split."
        },
        harvestingInfo: {
            maturityDuration: "65 – 85 days (~2.5 to 3 months)",
            whenReadyToHarvest: "When earheads turn brownish-tan and basal florets dry up",
            readinessSigns:
                "Leaves yellow slightly; compact cylindrical spikes harden; dark-grey/amber grains crack cleanly without milky juice when pressed.",
            postHarvestRemoval:
                "Cut mature earheads with sharp sickles, dry for 3–5 days on clean threshing floor before beating/threshing; harvest stalks at ground level for stover fodder or shred residues prior to Rabi sowing."
        }
    },
    {
        id: "cg-pulses-short",
        cropName: "Green Gram & Black Gram (Moong / Urad)",
        cropCategory: "Pulses",
        aliases: ["green gram", "moong", "black gram", "urad", "pulses"],
        waterRequirements: {
            waterNeeded: "Low (~300–400 mm)",
            wateringFrequency: "Rainfed in Kharif; every 10–12 days during Summer irrigated cultivation",
            growthStageNeeds:
                "More water needed: Pre-flowering (~25–30 DAS) and Pod Filling (~45 DAS). Less water needed: Avoid excessive early vegetative watering (triggers lush leaves and poor podding); stop once 70% pods turn dark.",
            bestTimeToWater:
                "Early morning light furrow irrigation; prevent standing water."
        },
        fertilizerSchedule: {
            suitableFertilizers: "Rhizobium + PSB biofertilizers, FYM, DAP or SSP (provides Phosphorus + Sulphur), foliar 2% DAP spray at flowering",
            whenToApply:
                "Rhizobium seed inoculation prior to sowing; full basal Phosphorus/Sulphur starter N dose at sowing; optional 2% DAP foliar spray at flowering & 15 days later.",
            frequency: "Single basal application at sowing (+ optional flowering foliar nutrition)",
            recommendedQuantity:
                "Legumes fix atmospheric N via Rhizobium — avoid heavy Urea! General ICAR acre starter guidance uses Soil Health Card P/S balance (~20–30 kg DAP or ~50 kg SSP + Rhizobium packet basal)."
        },
        harvestingInfo: {
            maturityDuration: "60 – 80 days (~2 to 2.5 months)",
            whenReadyToHarvest: "When 75%–85% of pods turn dark brown or black and rattle when shaken",
            readinessSigns:
                "Most pods turn black/brown-tan and dry cleanly; delay causes pod shattering loss in summer sun.",
            postHarvestRemoval:
                "Pick mature pods in 1–2 rounds (or harvest whole plants at dawn when dew softens pods to prevent shattering); incorporate nitrogen-rich green haulms into soil with rotavator as valuable green manure."
        }
    },
    {
        id: "cg-redgram",
        cropName: "Red Gram (Tur / Arhar / Pigeonpea)",
        cropCategory: "Pulses",
        aliases: ["red gram", "tur", "arhar", "pigeonpea", "togari", "icp 8863"],
        waterRequirements: {
            waterNeeded: "Low to moderate (~450–650 mm; deep taproot extracts subsoil moisture)",
            wateringFrequency: "Mostly rainfed; give 1–2 protective irrigations during prolonged post-monsoon dry spells",
            growthStageNeeds:
                "More water needed: Bud initiation/Flowering and Early Pod Development stages. Less water needed: Very sensitive to waterlogging — ridge sowing required in heavy black soils.",
            bestTimeToWater:
                "Early morning ridge-furrow irrigation when soil cracks in winter."
        },
        fertilizerSchedule: {
            suitableFertilizers: "Rhizobium + PSB biofertilizers, FYM, SSP or DAP (Sulphur aids protein formation), Zinc Sulphate where deficient",
            whenToApply:
                "Seed treatment with Rhizobium; full recommended Phosphatic + Starter Nitrogen + Sulphur dose as basal before sowing.",
            frequency: "Single basal dose at sowing",
            recommendedQuantity:
                "Soil Health Card dependent (~25–35 kg DAP or ~50–65 kg SSP/acre starter; avoid excess N which delays flowering)."
        },
        harvestingInfo: {
            maturityDuration: "145 – 175 days (~5 to 6 months)",
            whenReadyToHarvest: "When ~80% pods turn brownish-tan and dry",
            readinessSigns:
                "Majority of leaves shed cleanly; dry tan pods rattle loudly on shaking.",
            postHarvestRemoval:
                "Harvest plants close to soil or pick pods in two rounds; dry stems cleanly on yard before threshing; collect woody Tur stalks for farm fencing/biomass or shred & incorporate fallen nitrogen-rich leaves."
        }
    },
    {
        id: "cg-bengalgram",
        cropName: "Bengal Gram (Chickpea / Chana)",
        cropCategory: "Pulses",
        aliases: ["bengal gram", "chickpea", "chana", "kadale", "jg 11", "jaki 9218"],
        waterRequirements: {
            waterNeeded: "Low (~250–350 mm; thrives on conserved winter soil moisture)",
            wateringFrequency: "1 to 2 light irrigations in dry light soils (often zero irrigation on deep Vertisols)",
            growthStageNeeds:
                "More water needed: Branching (~30–35 DAS) and Pre-Pod Filling (~55–65 DAS). Less water needed: Avoid heavy irrigation at active flowering (triggers excess flower drop and wilt).",
            bestTimeToWater:
                "Early morning light furrow irrigation (never flood heavily)."
        },
        fertilizerSchedule: {
            suitableFertilizers: "Rhizobium + Trichoderma bio-inputs, FYM, DAP or SSP",
            whenToApply:
                "Treat seeds before sowing; place starter DAP/SSP below seed furrow at sowing.",
            frequency: "Single basal dose at sowing",
            recommendedQuantity:
                "Follow Soil Health Card (~20–30 kg DAP or ~40–60 kg SSP/acre starter + Rhizobium inoculant)."
        },
        harvestingInfo: {
            maturityDuration: "95 – 115 days (~3 to 4 months)",
            whenReadyToHarvest: "When leaves turn reddish-yellow/brown and drop, leaving dry crisp pods",
            readinessSigns:
                "Pods turn light straw-yellow and hard round seeds rattle inside; grain moisture <15%.",
            postHarvestRemoval:
                "Pull or cut whole plants early morning cleanly before sun warms brittle stems; stack to sun-dry for 3–4 days before threshing; retain chaff (bhusa) and leave nodulated root crowns to enrich Kharif soil."
        }
    },
    {
        id: "cg-groundnut",
        cropName: "Groundnut (Peanut)",
        cropCategory: "Oilseeds",
        aliases: ["groundnut", "peanut", "shengdana", "tmv 2", "gpbd 4", "kadiri 6"],
        waterRequirements: {
            waterNeeded: "Moderate (~450–650 mm; evenly distributed)",
            wateringFrequency: "Every 7–10 days in summer/Rabi sandy loams; supplemental irrigation during Kharif dry spells",
            growthStageNeeds:
                "More water needed: Flowering (~25–35 DAS), Peg Initiation & Penetration (~35–50 DAS — dry crust blocks pegs from entering soil!), and Pod Development (~55–80 DAS). Less water needed: Stop watering 10 days before harvest to prevent seed sprouting in soil.",
            bestTimeToWater:
                "Early morning sprinkler or gentle furrow irrigation keeping surface crust soft for peg penetration."
        },
        fertilizerSchedule: {
            suitableFertilizers: "FYM, SSP (preferred over DAP for Sulphur!), Gypsum (Calcium + Sulphur), MOP, Boron (prevents hollow heart), Rhizobium",
            whenToApply:
                "FYM + SSP + MOP + starter N at sowing; apply Gypsum along plant root rows during earthing-up at flowering/pegging (~40–45 DAS).",
            frequency: "Basal dose at sowing + Gypsum side-dressing at flowering (~40–45 DAS)",
            recommendedQuantity:
                "Verify Soil Health Card, bunch vs spreading variety & irrigated/rainfed status. SSP supplies essential Sulphur for oil; Gypsum (~80–150 kg/acre at flowering) supplies Calcium critical for kernel filling without pops."
        },
        harvestingInfo: {
            maturityDuration: "100 – 115 days (Bunch: ~100–105 days; Spreading: ~115–130 days)",
            whenReadyToHarvest: "When ~75%–80% pods show dark internal shell markings",
            readinessSigns:
                "Older leaves yellow and shed; inner lining of broken pod shells develops distinct dark brown/black blotches; kernels turn characteristic pink/rose-red and exude oil when pressed.",
            postHarvestRemoval:
                "Uproot plants cleanly (give tiny softening light irrigation 2 days prior ONLY if black soil hardened); invert vines for 2–3 days field drying to ~10% moisture before stripping pods; feed dried groundnut haulms as high-protein fodder."
        }
    },
    {
        id: "cg-soybean",
        cropName: "Soybean",
        cropCategory: "Oilseeds",
        aliases: ["soybean", "soyabean", "soya", "js 335", "kds 726", "phule sangam"],
        waterRequirements: {
            waterNeeded: "Moderate (~450–650 mm monsoon crop)",
            wateringFrequency: "Largely rainfed Kharif; give protective irrigation during >15-day monsoon gaps at pod fill",
            growthStageNeeds:
                "More water needed: Pod Initiation and Seed Filling (~55–80 DAS). Less water needed: Broad-Bed & Furrow (BBF) drainage essential during heavy rains; stop irrigation once pods yellow.",
            bestTimeToWater:
                "Early morning light furrow irrigation."
        },
        fertilizerSchedule: {
            suitableFertilizers: "Rhizobium japonicum + PSB, FYM, SSP (or DAP + Sulphur), MOP",
            whenToApply:
                "Inoculate seed with Rhizobium; apply all starter N, P, K & Sulphur as basal dose before sowing.",
            frequency: "Single basal application at sowing",
            recommendedQuantity:
                "Soil Health Card dependent; ICAR/Maharashtra-Karnataka SAU guidance emphasizes basal P + S (via SSP) and low starter N paired with Rhizobium."
        },
        harvestingInfo: {
            maturityDuration: "95 – 110 days (~3.5 months)",
            whenReadyToHarvest: "Promptly when ~95% pods turn tan/golden-brown (~14%–15% grain moisture)",
            readinessSigns:
                "Leaves turn yellow and drop nearly completely; pods turn brown-tan and seeds shrink slightly rattling cleanly inside.",
            postHarvestRemoval:
                "Harvest immediately at physiological ripeness (delayed harvest causes sudden shatter losses in afternoon heat); thresh gently at slow drum speed to avoid cracking fragile soy embryos; recycle fallen leaf mulch into Vertisol topsoil."
        }
    },
    {
        id: "cg-sunflower",
        cropName: "Sunflower",
        cropCategory: "Oilseeds",
        aliases: ["sunflower", "suryamukhi", "kbsh 44", "morden"],
        waterRequirements: {
            waterNeeded: "Moderate (~400–550 mm; photo-insensitive short crop)",
            wateringFrequency: "Every 10–12 days in Rabi/Summer light soils",
            growthStageNeeds:
                "More water needed: Button/Star-Bud Initiation (~30–35 DAS), Flowering (~50–60 DAS), and Seed Filling (~70–80 DAS). Less water needed: Avoid waterlogging at seedling emergence; stop 10–12 days before harvest.",
            bestTimeToWater:
                "Early morning (before 9:00 AM) to encourage honeybee pollination during cooler hours."
        },
        fertilizerSchedule: {
            suitableFertilizers: "FYM, Urea, SSP or DAP, MOP, Boron (improves seed filling/oil content), Sulphur",
            whenToApply:
                "Full P, K, S & 50% N as basal; balance 50% N at ~30 DAS (star-bud stage); dilute Boron spray (~0.2%) on capitulum during ray-floret stage if B-deficient.",
            frequency: "Basal dose + 1 top-dressing (~30 DAS)",
            recommendedQuantity:
                "Verify hybrid vs composite & Soil Health Card (hybrids utilize higher N+P+S; avoid excess late N which causes head rot/lodging)."
        },
        harvestingInfo: {
            maturityDuration: "80 – 98 days (~3 months)",
            whenReadyToHarvest: "When the back of flower heads turns lemon-yellow and outer bracts turn brown",
            readinessSigns:
                "Back side of the floral disc shifts from green to lemon-yellow; floral ray petals drop cleanly; seeds feel plump and hard.",
            postHarvestRemoval:
                "Cut mature heads early before birds cause shatter loss, dry heads for 3–4 days until moisture reaches <=9% before threshing; chop stalks cleanly for compost/mulch."
        }
    },
    {
        id: "cg-cotton",
        cropName: "Cotton",
        cropCategory: "Commercial Crops",
        aliases: ["cotton", "kapas", "bg-ii", "bollgard", "dch 32", "suraj"],
        waterRequirements: {
            waterNeeded: "Moderate (~600–850 mm over long 5–6 month cycle)",
            wateringFrequency: "Rainfed on deep black soil; every 12–18 days in irrigated ridges or drip fertigation every 2–3 days",
            growthStageNeeds:
                "More water needed: Square Formation (~45 DAS), Flowering (~60–80 DAS), and Boll Development. Less water needed: Waterlogging causes wilt/shedding; withhold irrigation once 30%–40% bolls open so late bolls split cleanly.",
            bestTimeToWater:
                "Early morning alternate-furrow or drip irrigation (avoid wetting foliage heavily at night)."
        },
        fertilizerSchedule: {
            suitableFertilizers: "FYM, DAP or NPK Complex, Urea, MOP, Magnesium Sulphate & Foliar Boron/KNO₃ during boll set",
            whenToApply:
                "FYM + P + 25%–50% N + part K basal; split remaining Nitrogen and Potash at Square Formation (~35–45 DAS) and Peak Flowering (~65–75 DAS).",
            frequency: "Basal dose + 2 to 3 split applications (or weekly drip fertigation schedules)",
            recommendedQuantity:
                "Depends strongly on Bt hybrid vs non-Bt variety & Soil Health Card (check KVK/ICAR-CICR schedule for irrigated vs rainfed plots)."
        },
        harvestingInfo: {
            maturityDuration: "150 – 190 days (~5 to 6.5 months)",
            whenReadyToHarvest: "In 3–4 progressive pickings when bolls burst fully open dry",
            readinessSigns:
                "Bolls split open completely exposing dry fluffy white seed-cotton free of morning dew.",
            postHarvestRemoval:
                "Pick clean dry open bolls mid-morning (never during wet dew to protect lint colour/grade); shred stalks and incorporate with rotavator immediately after final picking to break pink bollworm carry-over (never leave standing stalks)."
        }
    },
    {
        id: "cg-sugarcane",
        cropName: "Sugarcane",
        cropCategory: "Commercial Crops",
        aliases: ["sugarcane", "ganna", "kabbu", "co 86032", "co 0238"],
        waterRequirements: {
            waterNeeded: "High (~1,500–2,200 mm annual crop; drip irrigation saves 40%+ water)",
            wateringFrequency: "Every 7–10 days during hot dry summer formative phase; 12–18 days in winter",
            growthStageNeeds:
                "Most water needed: Germination & Formative Phase (0–120 days after planting for tillering) and Grand Growth Phase (120–270 days). Less water needed: Restrict irrigation during final ripening (~30 days before harvest) to concentrate sucrose.",
            bestTimeToWater:
                "Early morning furrow or sub-surface/surface drip irrigation."
        },
        fertilizerSchedule: {
            suitableFertilizers: "FYM / Pressmud Compost, SSP or DAP, Urea, MOP, Zinc/Ferrous Sulphate (on calcareous soils), Azospirillum & Acetobacter",
            whenToApply:
                "Basal organic + P; split Nitrogen and Potash at 30, 60, and 90–120 days (final earthing-up); avoid late N after 150 days as it lowers sugar recovery.",
            frequency: "Basal dose + 3 split top-dressings within first 4 months (or scheduled drip fertigation)",
            recommendedQuantity:
                "High nutrient feeder — verify exact Adsali vs 12-month plant/ratoon crop rate via Soil Health Card & ICAR-SBI / state sugar factory advisory."
        },
        harvestingInfo: {
            maturityDuration: "11 – 14 months (Adsali up to 16–18 months)",
            whenReadyToHarvest: "When cane Brix reaches 18%–20%, sucrose >=15%, and top-to-bottom Brix ratio approaches 1.0",
            readinessSigns:
                "Lower leaves dry/yellow and shed smoothly; canes sound hollow/metallic when tapped; field pocket Brix reading hits 18%–20% evenly between top and bottom internodes.",
            postHarvestRemoval:
                "Cut stalks flush with soil surface using sharp cane knives to encourage healthy uniform ratoon buds (mill within 24 hours); retain dry trash on inter-rows as moisture mulch (trash mulching instead of burning trash!) before ratoon irrigation."
        }
    },
    {
        id: "cg-tomato",
        cropName: "Tomato",
        cropCategory: "Vegetables",
        aliases: ["tomato", "tamatar", "arka rakshak", "pusa ruby"],
        waterRequirements: {
            waterNeeded: "Moderate (~450–600 mm evenly regulated; avoids moisture shocks)",
            wateringFrequency: "Every 4–7 days via furrow (or every 1–2 days via drip) depending on summer vs winter",
            growthStageNeeds:
                "More water needed: Flowering, Fruit Set, and Rapid Fruit Enlargement stages. Irregular alternate drought + sudden heavy watering causes Fruit Cracking & Blossom-End Rot (BER).",
            bestTimeToWater:
                "Early morning (before 9:00 AM) at root zone via drip or furrow — NEVER overhead evening spray on foliage (reduces early/late blight fungus)."
        },
        fertilizerSchedule: {
            suitableFertilizers: "Well-decomposed FYM/Vermicompost, DAP/SSP, NPK water-soluble grades (19-19-19, 13-0-45), Calcium Nitrate, Neem Cake, Boron foliar spray",
            whenToApply:
                "Organic manure + P + basal NPK prior to transplanting; split top-dressings / weekly drip fertigation from 15 DAT through peak fruiting.",
            frequency: "Basal + 3 furrow splits OR regular weekly/twice-weekly drip fertigation",
            recommendedQuantity:
                "Hybrids (indeterminate staked) need higher balanced NPK + Calcium/Boron than open-pollinated varieties; confirm exact schedule via Soil Health Card & ICAR-IIHR guidelines."
        },
        harvestingInfo: {
            maturityDuration: "115 – 140 days total crop (first picking ~60–70 days after transplanting)",
            whenReadyToHarvest: "In multiple hand pickings every 3–5 days matched to market distance",
            readinessSigns:
                "Local fresh market: Red-ripe stage (>90% red skin). Long-distance shipping: Breaker / Turning stage (blossom end turns yellowish-pink/orange).",
            postHarvestRemoval:
                "Twist fruits gently leaving clean calyx intact into ventilated plastic crates shaded from direct sun. After final harvest, pull out old vines & stakes; burn/deep-bury severely blight/ToLCV-infected vines away from the plot instead of composting on-site."
        }
    },
    {
        id: "cg-onion",
        cropName: "Onion",
        cropCategory: "Vegetables",
        aliases: ["onion", "pyaz", "eerulli", "arka kalyan", "bhima super"],
        waterRequirements: {
            waterNeeded: "Moderate (~350–500 mm shallow root crop)",
            wateringFrequency: "Frequent light irrigation every 5–8 days (shallow roots sit in top 15–20 cm soil)",
            growthStageNeeds:
                "More water needed: Immediately after transplanting and Bulb Initiation / Enlargement (~45–90 DAT). Less water needed: Stop watering strictly 10–15 days BEFORE harvest so necks dry cleanly and bulbs store without rotting!",
            bestTimeToWater:
                "Early morning gentle sprinkler, drip, or shallow flat-bed/broad-bed furrow watering."
        },
        fertilizerSchedule: {
            suitableFertilizers: "FYM/Vermicompost, SSP (Sulphur boosts pungency & storage!), Urea, MOP or SOP, Zinc/Boron where soil deficient",
            whenToApply:
                "Full FYM + P + Sulphur + K + 50% N before transplanting; balance 50% N split at ~30 DAT and ~45 DAT; avoid late N after 60 DAT (triggers thick necks/bolting).",
            frequency: "Basal dose + 2 early vegetative splits",
            recommendedQuantity:
                "Follow Soil Health Card & ICAR-DOGR (Directorate of Onion and Garlic Research) rates matched to Kharif vs Rabi storage crop."
        },
        harvestingInfo: {
            maturityDuration: "105 – 130 days after transplanting",
            whenReadyToHarvest: "When ~50%–75% plant tops show natural neck-fall",
            readinessSigns:
                "Leaves turn pale yellow-brown, necks soften and bend/droop over naturally (neck-fall stage), and outer bulb skins tighten into deep red/white market colour.",
            postHarvestRemoval:
                "Loosen shallow bulbs carefully avoiding bruising; cure harvested plants in windrows with leaves covering bulbs for 3–5 days, then trim tops leaving a 2.5 cm dry neck before storing in ventilated bamboo/wire sheds."
        }
    },
    {
        id: "cg-chilli",
        cropName: "Chilli (Mirchi)",
        cropCategory: "Vegetables",
        aliases: ["chilli", "mirchi", "byadgi", "pusa jwala"],
        waterRequirements: {
            waterNeeded: "Moderate (~450–650 mm)",
            wateringFrequency: "Every 6–10 days in furrows (2–3 days via drip); never flood root collar",
            growthStageNeeds:
                "More water needed: Flowering and Pod Set stages. Less water needed: Avoid waterlogging at all stages (causes Phytophthora root rot and flower drop).",
            bestTimeToWater:
                "Early morning along alternate ridges/drip lines so base stems remain dry."
        },
        fertilizerSchedule: {
            suitableFertilizers: "FYM/Vermicompost + Neem Cake, DAP/SSP, Urea, MOP, Calcium Nitrate & Boron/Zinc foliar sprays",
            whenToApply:
                "Basal organic manure + P + part N/K; top-dress remaining N and K at ~30 DAT, ~60 DAT, and after 2nd picking to sustain flushes.",
            frequency: "Basal + 3 to 4 pick-stage splits (or drip fertigation)",
            recommendedQuantity:
                "Irrigated hybrids require higher balanced Potash/Calcium than rainfed Byadgi belts; follow Soil Health Card & SAU package."
        },
        harvestingInfo: {
            maturityDuration: "140 – 170 days (green picking starts ~65–75 DAT; dry red ~110+ DAT)",
            whenReadyToHarvest: "Pick green pods shiny & firm; pick dry chillies once deep red pods begin crinkling cleanly",
            readinessSigns:
                "Green market: Full glossy firm dark-green size. Dry market: Fruits turn rich deep red/crimson and lose turgor slightly on plant.",
            postHarvestRemoval:
                "Pick gently with pedicel/stalk intact; sun-dry red chillies on clean tarpaulins/concrete yards turning evenly to ~10% moisture without bleaching. Uproot old plants cleanly after final picking to break thrips/mite cycles."
        }
    },
    {
        id: "cg-potato",
        cropName: "Potato",
        cropCategory: "Vegetables",
        aliases: ["potato", "aloo", "alu", "kufri jyoti", "kufri bahar"],
        waterRequirements: {
            waterNeeded: "Moderate (~450–600 mm light cool-season frequent watering)",
            wateringFrequency: "Every 6–10 days keeping ridges moist (about 50%–65% depth without saturating furrows)",
            growthStageNeeds:
                "More water needed: Stolonization & Tuber Initiation (~25–35 DAS) and Tuber Bulking (~45–75 DAS) — uneven water causes misshapen/hollow-heart tubers! Less water needed: Stop watering 10–12 days before dehaulming/digging to harden skin.",
            bestTimeToWater:
                "Early morning light furrow irrigation (never submerge top of potato ridges)."
        },
        fertilizerSchedule: {
            suitableFertilizers: "Well-decomposed FYM, DAP or SSP, Urea, Sulphate of Potash (SOP) or MOP (SOP gives better chip quality), Calcium/Zinc if needed",
            whenToApply:
                "Full FYM + P + K + 50% N in ridges at planting; remaining 50% N side-dressed at earthing-up (~25–30 DAS).",
            frequency: "Basal at planting + 1 top-dressing at earthing-up",
            recommendedQuantity:
                "High Potassium + Phosphorus demand crop — follow ICAR-CPRI (Central Potato Research Institute) & Soil Health Card recommendations."
        },
        harvestingInfo: {
            maturityDuration: "90 – 110 days (~3 to 3.5 months)",
            whenReadyToHarvest: "10–15 days after cutting/dehaulming yellowing foliage once tuber skin sets firmly",
            readinessSigns:
                "Haulms turn yellow and dry naturally; rubbed tuber skin no longer peels off easily under gentle thumb pressure.",
            postHarvestRemoval:
                "Cut haulms (dehaulm) cleanly 10–12 days prior to digging to cure tuber skin against bruising; lift potatoes gently in dry morning soil using potato digger/spade, shade-cure for 10 days before cold storage or market grading."
        }
    },
    {
        id: "cg-watermelon",
        cropName: "Watermelon",
        cropCategory: "Fruits",
        aliases: ["watermelon", "tarbuj", "kallangadi", "arka manik", "sugar baby"],
        waterRequirements: {
            waterNeeded: "Moderate (~400–550 mm; drought-tolerant roots once established)",
            wateringFrequency: "Every 4–7 days during hot summer growth (or daily light drip cycles)",
            growthStageNeeds:
                "More water needed: Vine Running, Flowering, and Fruit Sizing stages. Less water needed: Reduce moisture strictly 7–10 days before maturity (excess water near harvest dilutes fruit sweetness and splits rinds!).",
            bestTimeToWater:
                "Early morning in root basin/drip lines — keep developing vines and leaves dry to suppress powdery/downy mildew."
        },
        fertilizerSchedule: {
            suitableFertilizers: "FYM/Vermicompost + Neem Cake, DAP/SSP, Urea, MOP / Water-Soluble Potassium Nitrate (for sugar sweetness), Boron foliar spray",
            whenToApply:
                "FYM + Neem Cake + P + K + 50% N in vine pits prior to sowing; remaining N & soluble K at vining (~25–30 DAS) and fruit-setting (~45 DAS).",
            frequency: "Basal pit dose + 2 top-dressings (or drip fertigation)",
            recommendedQuantity:
                "Match pit density & soil fertility per Soil Health Card and ICAR-IIHR horticultural recommendations (Potash during fruit sizing elevates sugar Brix)."
        },
        harvestingInfo: {
            maturityDuration: "85 – 110 days (~3 to 3.5 months)",
            whenReadyToHarvest: "30–35 days after fruit set (~85–110 DAS depending on variety)",
            readinessSigns:
                "Coiled tendril right next to the fruit stem dries brown completely; ground spot belly turns from white to rich creamy-yellow; fruit produces a dull hollow thump when tapped.",
            postHarvestRemoval:
                "Cut fruits cleanly leaving a 3–5 cm stem attached (never pull violently from vine) in cool morning hours; remove dead melon vines & decayed culls promptly after harvest to prevent fruit-fly carry-over."
        }
    }
];

/**
 * Finds matching crop guidance records by crop ID selection or farmer search text.
 * Supports whole-word preference before prefix match so unrelated crops never leak.
 */
export function filterCropGuidanceCatalogue({ selectedCropId = "All", search = "" } = {}) {
    if (selectedCropId && selectedCropId !== "All") {
        const direct = CROP_GUIDANCE_CATALOGUE.find((c) => c.id === selectedCropId);
        return direct ? [direct] : [];
    }
    const q = String(search || "").trim().toLowerCase();
    if (!q) return [];
    const tokens = q.split(/\s+/).filter(Boolean);
    const matchEntry = (entry, exactWords) => {
        const hay = `${entry.cropName} ${entry.cropCategory} ${(entry.aliases || []).join(" ")}`.toLowerCase();
        return tokens.every((tok) => {
            const esc = tok.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            return new RegExp(exactWords ? `(?:^|[^a-z0-9])${esc}(?:$|[^a-z0-9])` : `(?:^|[^a-z0-9])${esc}`).test(hay);
        });
    };
    const exact = CROP_GUIDANCE_CATALOGUE.filter((e) => matchEntry(e, true));
    if (exact.length > 0) return exact;
    return CROP_GUIDANCE_CATALOGUE.filter((e) => matchEntry(e, false));
}
