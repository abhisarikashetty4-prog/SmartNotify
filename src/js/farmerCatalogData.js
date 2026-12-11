export const EQUIPMENT_PRICE_UNAVAILABLE = "Price information unavailable";
export const FERTILIZER_PRICE_UNAVAILABLE = "Price unavailable";

/**
 * Curated agricultural machinery reference catalogue for Farmer Equipment Availability (15 categories).
 * Never alters Fertilizer, Weather, Seed, or Medical data.
 */
export const FARM_EQUIPMENT_CATALOGUE = [
    {
        id: "equip-tractor-45hp",
        equipmentName: "Agricultural Tractor (35–55 HP)",
        category: "Tractors",
        imageUrl: "",
        description: "Multi-purpose farm tractor suitable for primary tillage, puddling, haulage, rotavator operation, and PTO-driven implements.",
        specifications: "35–55 HP 2WD/4WD diesel engine, 540 RPM PTO, 1,200–1,800 kg 3-point hydraulic lift capacity",
        condition: "New OEM purchase / CHC custom hiring (used units depend on engine hours)",
        supportsBuying: true,
        supportsRenting: true
    },
    {
        id: "equip-power-tiller",
        equipmentName: "Power Tiller (8–15 HP Walk-Behind)",
        category: "Power tillers",
        imageUrl: "",
        description: "Compact self-propelled walk-behind tiller suited for small holdings, wet paddy puddling, inter-row cultivation, and orchard tillage.",
        specifications: "Below 8 BHP to 15 HP diesel engine, rotary cage/tyne attachment, 600–900 mm tilling width",
        condition: "New purchase (SMAM subsidy 40%–50% eligible) / Contact CHC for rental",
        supportsBuying: true,
        supportsRenting: true
    },
    {
        id: "equip-combine-harvester",
        equipmentName: "Combine Harvester (Track / Wheel Type)",
        category: "Harvesters",
        imageUrl: "",
        description: "Self-propelled grain harvesting machine performing reaping, threshing, and winnowing in a single pass for paddy, wheat, and maize.",
        specifications: "75–101+ HP diesel engine, 4.0–4.5 m cutter bar, pneumatic wheel & wet-field rubber track models",
        condition: "CHC hourly/per-acre custom hiring / High-value institutional OEM order",
        supportsBuying: true,
        supportsRenting: true
    },
    {
        id: "equip-rotavator",
        equipmentName: "Tractor-Mounted Rotary Tiller (Rotavator)",
        category: "Rotavators",
        imageUrl: "",
        description: "PTO-driven L/C-blade rotary tillage implement preparing fine seedbeds and wet paddy puddling in minimal tractor passes.",
        specifications: "4–7 ft working width, 30–54 boron-steel L/C blades, requires 35–55 HP tractor PTO",
        condition: "New implement purchase / CHC hourly & per-acre rental",
        supportsBuying: true,
        supportsRenting: true
    },
    {
        id: "equip-cultivator-9tyne",
        equipmentName: "Spring-Loaded Rigid / 9–11 Tyne Cultivator",
        category: "Cultivators",
        imageUrl: "",
        description: "Secondary tillage implement used for seedbed loosening, clod breaking, and inter-row weed eradication.",
        specifications: "9–11 spring-loaded/rigid tynes, reversible shovels, 3-point CAT-I/II linkage for 35–50 HP tractors",
        condition: "New purchase / Often bundled with tractor CHC hire",
        supportsBuying: true,
        supportsRenting: true
    },
    {
        id: "equip-mb-plough",
        equipmentName: "Mould Board (MB) / Hydraulic Reversible Plough",
        category: "Ploughs",
        imageUrl: "",
        description: "Tractor-mounted primary tillage implement for deep soil inversion, crop residue incorporation, and hard-pan breaking.",
        specifications: "2-bottom / 3-bottom hydraulic reversible MB or disc plough, 35–55 HP tractor requirement",
        condition: "New implement purchase / CHC hourly & per-acre rental",
        supportsBuying: true,
        supportsRenting: true
    },
    {
        id: "equip-seed-drill",
        equipmentName: "Multi-Crop Seed-Cum-Fertilizer Drill / Zero-Till",
        category: "Seed drills",
        imageUrl: "",
        description: "Precision row-planting attachment ensuring uniform seed depth, row spacing, and simultaneous basal fertilizer placement.",
        specifications: "9–11 row fluted roller metering mechanism, adjustable row spacing (zero-till & super seeder variants)",
        condition: "New purchase (SMAM subsidized) / Contact local CHC for sowing rental",
        supportsBuying: true,
        supportsRenting: true
    },
    {
        id: "equip-sprayer",
        equipmentName: "Battery / Power Knapsack & Engine Sprayer",
        category: "Sprayers",
        imageUrl: "",
        description: "Pressurized pesticide, herbicide, and foliar nutrient spraying equipment available in portable knapsack and engine-driven models.",
        specifications: "16–20 L battery knapsack (12V 8–12Ah) & high-volume 2-stroke/4-stroke engine sprayers",
        condition: "New retail purchase (40%–50% SMAM plant-protection subsidy eligible)",
        supportsBuying: true,
        supportsRenting: true
    },
    {
        id: "equip-water-pump",
        equipmentName: "Agricultural Centrifugal / Submersible Water Pump",
        category: "Water pumps",
        imageUrl: "",
        description: "Diesel or electric irrigation water lifting pump for borewells, open wells, farm ponds, and canal delivery.",
        specifications: "3–10 HP diesel/electric monoblock or submersible pump set, 50–100 mm suction/delivery",
        condition: "New purchase (used pump sets vary by motor condition)",
        supportsBuying: true,
        supportsRenting: true
    },
    {
        id: "equip-thresher",
        equipmentName: "Multi-Crop Axial Flow Thresher",
        category: "Threshers",
        imageUrl: "",
        description: "Stationary or tractor-PTO thresher for separating grain cleanly from paddy, wheat, maize, sorghum, and pulse stalks.",
        specifications: "500–1,000+ kg/hr grain output capacity, tractor-PTO or 20–50 HP motor compatible",
        condition: "New purchase / Seasonal CHC threshing hire",
        supportsBuying: true,
        supportsRenting: true
    },
    {
        id: "equip-tractor-trailer",
        equipmentName: "Hydraulic Tipping Tractor Trailer (Trolley)",
        category: "Tractor trailers",
        imageUrl: "",
        description: "Heavy-duty farm haulage trailer for transporting harvested produce, fertilizers, FYM, and inputs between field and mandi.",
        specifications: "3–6 Tonne payload capacity, single/double axle steel body with hydraulic tipping cylinder",
        condition: "New or locally fabricated trailer purchase / Per-hour or per-trip hire",
        supportsBuying: true,
        supportsRenting: true
    },
    {
        id: "equip-irrigation-sprinkler",
        equipmentName: "Portable / Mini Sprinkler Irrigation Equipment",
        category: "Irrigation equipment",
        imageUrl: "",
        description: "Overhead pressurized sprinkler lateral pipes, risers, and rain-gun assemblies for uniform field irrigation across undulating plots.",
        specifications: "Portable HDPE/aluminium coupler pipes, micro/mini-sprinklers, or high-discharge rain guns",
        condition: "New kit purchase (45%–55% PMKSY Per Drop More Crop subsidy eligible)",
        supportsBuying: true,
        supportsRenting: false
    },
    {
        id: "equip-drip-irrigation",
        equipmentName: "Drip Micro-Irrigation & Fertigation System",
        category: "Drip irrigation systems",
        imageUrl: "",
        description: "Precision root-zone emitter, mainline, sand/screen filter, and venturi fertigation setup cutting irrigation water use significantly.",
        specifications: "12–16 mm inline/online drip laterals, hydrocyclone/disc filter, pressure gauge & venturi injector",
        condition: "New permanent installation (45%–55% PMKSY Per Drop More Crop subsidy eligible)",
        supportsBuying: true,
        supportsRenting: false
    },
    {
        id: "equip-weeder",
        equipmentName: "Power-Operated Agricultural Inter-Row Weeder",
        category: "Agricultural weeders",
        imageUrl: "",
        description: "Self-propelled or walk-behind rotary blade weeder for fast inter-row weeding and topsoil aeration in vegetables, cotton, and sugarcane.",
        specifications: "2–7 HP petrol/diesel inter-cultivator, 30–60 cm adjustable tilling blades",
        condition: "New purchase (40%–50% SMAM subsidy eligible) / Contact CHC",
        supportsBuying: true,
        supportsRenting: true
    },
    {
        id: "equip-laser-leveller",
        equipmentName: "Laser Land Leveller & Ancillary Farm Machinery",
        category: "Other agricultural machinery",
        imageUrl: "",
        description: "Precision laser-guided scraper bucket ensuring dead-level fields, uniform crop emergence, and water savings (alongside chaff cutters & bund makers).",
        specifications: "Tractor-mounted laser transmitter/receiver control box + 6–7 ft hydraulic scraper bucket (50+ HP)",
        condition: "CHC custom hiring / Institutional purchase",
        supportsBuying: true,
        supportsRenting: true
    }
];

/**
 * Verified published Indian agricultural equipment price & CHC custom-hiring reference benchmarks
 * (SMAM, NABARD, PMKSY Per Drop More Crop, TNAU / State Agricultural Engineering schedules).
 * Used strictly as labeled ESTIMATED PRICE fallback when no live dealer feed is configured;
 * dimensions lacking an observed published rate report "Price information unavailable".
 */
export const PUBLISHED_EQUIPMENT_PRICE_LIST = {
    "equip-tractor-45hp": {
        buyingPriceDisplay: "₹5,00,000 – ₹10,00,000+ (35–55+ HP OEM range; SMAM subsidy cap ₹75,000 – ₹1,25,000)",
        rentalPriceDisplay: "₹350 – ₹900 / hour (State/CHC & private tractor custom hiring)",
        buyingSortNum: 500000,
        rentalSortNum: 350,
        priceSource: "SMAM Farm Mechanization Benchmarks & State CHC Custom Hiring Schedule",
        publicationDate: "2025–2026 Season"
    },
    "equip-power-tiller": {
        buyingPriceDisplay: "₹80,000 – ₹2,00,000 (SMAM unit cost ceiling ₹1.00L <8 BHP | ₹1.50L >=8 BHP)",
        rentalPriceDisplay: "Price information unavailable (Contact local CHC for hourly rate)",
        buyingSortNum: 80000,
        rentalSortNum: null,
        priceSource: "SMAM Subsidy Guidelines (DAC&FW) & Retail OEM Market Range",
        publicationDate: "2025–2026 Season"
    },
    "equip-combine-harvester": {
        buyingPriceDisplay: "Price information unavailable (Request state-empanelled SMAM / OEM CHC tender quote)",
        rentalPriceDisplay: "₹900 – ₹1,200 / hour (Wheel-type; ₹1,400–₹2,200 / acre) | ₹1,500 – ₹2,500 / hour (Track-type)",
        buyingSortNum: null,
        rentalSortNum: 900,
        priceSource: "SMAM CHC Norms & State Agricultural Engineering Combine Hire Rates",
        publicationDate: "2025–2026 Season"
    },
    "equip-rotavator": {
        buyingPriceDisplay: "₹70,000 – ₹1,45,000 (Mini 4 ft to Heavy 5–7 ft tractor-mounted)",
        rentalPriceDisplay: "₹300 – ₹700 / hour (or ₹800 – ₹1,600 / acre with tractor)",
        buyingSortNum: 70000,
        rentalSortNum: 300,
        priceSource: "SMAM Implement Benchmarks & CHC Custom Hiring Rates",
        publicationDate: "2025–2026 Season"
    },
    "equip-cultivator-9tyne": {
        buyingPriceDisplay: "₹35,000 – ₹75,000 (9–11 tyne rigid / spring-loaded cultivator)",
        rentalPriceDisplay: "Price information unavailable (Typically bundled with tractor CHC hire)",
        buyingSortNum: 35000,
        rentalSortNum: null,
        priceSource: "SMAM Farm Implement Cost Norms",
        publicationDate: "2025–2026 Season"
    },
    "equip-mb-plough": {
        buyingPriceDisplay: "₹40,000 – ₹90,000 (MB / Reversible Plough)",
        rentalPriceDisplay: "₹200 – ₹400 / hour (or ₹400 – ₹700 / acre bundled with tractor)",
        buyingSortNum: 40000,
        rentalSortNum: 200,
        priceSource: "SMAM Cost Norms & State CHC Custom Hiring Schedule",
        publicationDate: "2025–2026 Season"
    },
    "equip-seed-drill": {
        buyingPriceDisplay: "₹40,000 – ₹70,000 (Conventional drill) | ₹2,15,000 – ₹3,10,000 (Zero-Till Super Seeder)",
        rentalPriceDisplay: "Price information unavailable (Contact local CHC / KVK for sowing hire)",
        buyingSortNum: 40000,
        rentalSortNum: null,
        priceSource: "SMAM & State Agricultural Subsidy Benchmark Schedule",
        publicationDate: "2025–2026 Season"
    },
    "equip-sprayer": {
        buyingPriceDisplay: "₹2,500 – ₹10,000 (Battery/Manual Knapsack) | ₹10,000 – ₹35,000 (Engine/Power Sprayer)",
        rentalPriceDisplay: "Price information unavailable (Primarily owner-purchased; 40%–50% SMAM subsidy)",
        buyingSortNum: 2500,
        rentalSortNum: null,
        priceSource: "SMAM Plant Protection Equipment Benchmarks",
        publicationDate: "2025–2026 Season"
    },
    "equip-water-pump": {
        buyingPriceDisplay: "₹15,000 – ₹50,000+ (3–10 HP Diesel / Electric irrigation pump set)",
        rentalPriceDisplay: "Price information unavailable (Owner-purchased / Verify local pump hire)",
        buyingSortNum: 15000,
        rentalSortNum: null,
        priceSource: "NABARD Model Unit Cost Benchmarks",
        publicationDate: "2025–2026 Season"
    },
    "equip-thresher": {
        buyingPriceDisplay: "₹90,000 – ₹2,50,000 (500–1,000+ kg/hr multi-crop axial flow thresher)",
        rentalPriceDisplay: "Price information unavailable (Contact local CHC for grain-threshing rate)",
        buyingSortNum: 90000,
        rentalSortNum: null,
        priceSource: "SMAM Post-Harvest Machinery Benchmark Ceiling",
        publicationDate: "2025–2026 Season"
    },
    "equip-tractor-trailer": {
        buyingPriceDisplay: "₹1,00,000 – ₹2,50,000+ (3–6 Tonne agricultural tipping trailer)",
        rentalPriceDisplay: "₹300 – ₹500 / hour (or per-trip transport rate)",
        buyingSortNum: 100000,
        rentalSortNum: 300,
        priceSource: "NABARD Unit Cost & State CHC Custom Hiring Schedule",
        publicationDate: "2025–2026 Season"
    },
    "equip-irrigation-sprinkler": {
        buyingPriceDisplay: "₹19,600 / ha (Portable) | ₹31,600 / ha (Rain Gun) | ₹36,600 / ha (Semi-Permanent) | ₹85,200 / ha (Mini-Sprinkler)",
        rentalPriceDisplay: "Permanent field setup (rental not applicable)",
        buyingSortNum: 19600,
        rentalSortNum: null,
        priceSource: "PMKSY – Per Drop More Crop (DA&FW) Indicative Cost Norms",
        publicationDate: "2025–2026 Season"
    },
    "equip-drip-irrigation": {
        buyingPriceDisplay: "₹25,000 – ₹1,30,000+ / hectare (varies by crop row spacing; 45%–55% PMKSY subsidy eligible)",
        rentalPriceDisplay: "Permanent field setup (rental not applicable)",
        buyingSortNum: 25000,
        rentalSortNum: null,
        priceSource: "PMKSY – Per Drop More Crop (DA&FW) Indicative Cost Norms",
        publicationDate: "2025–2026 Season"
    },
    "equip-weeder": {
        buyingPriceDisplay: "₹25,000 – ₹90,000 (Walk-behind retail) | ₹60,000 – ₹1,25,000 (SMAM Heavy-Duty cap)",
        rentalPriceDisplay: "Price information unavailable (Contact local CHC / FPO machinery bank)",
        buyingSortNum: 25000,
        rentalSortNum: null,
        priceSource: "SMAM Inter-Cultivation Weeder Benchmarks",
        publicationDate: "2025–2026 Season"
    },
    "equip-laser-leveller": {
        buyingPriceDisplay: "Price information unavailable (Contact OEM dealer / CHC cluster tender rate)",
        rentalPriceDisplay: "₹800 – ₹1,500 / hour (Laser Land Leveller with tractor CHC benchmark)",
        buyingSortNum: null,
        rentalSortNum: 800,
        priceSource: "SMAM & State CHC Custom Hiring Center Rate Benchmarks",
        publicationDate: "2025–2026 Season"
    }
};

/**
 * Resolves equipment prices prioritizing Actual verified dealer/CHC feed first,
 * falling back to clearly labeled ESTIMATED PRICE published references, and honest unavailability otherwise.
 */
export function resolveEquipmentPriceRecord(equip, live = null, fetchedAtIso = "") {
    const hasBuy = live && Number.isFinite(Number(live.buyingPrice));
    const hasRent = live && Number.isFinite(Number(live.rentalPrice));
    if (live && (hasBuy || hasRent)) {
        const buyNum = hasBuy ? Number(live.buyingPrice) : null;
        const rentNum = hasRent ? Number(live.rentalPrice) : null;
        return {
            ...equip,
            imageUrl: String(live.imageUrl || equip.imageUrl || "").trim(),
            priceType: "Actual",
            priceTypeBadge: "ACTUAL PRICE",
            buyingPrice:
                buyNum !== null
                    ? `₹${buyNum.toLocaleString("en-IN")}`
                    : equip.supportsBuying
                      ? EQUIPMENT_PRICE_UNAVAILABLE
                      : "Not applicable",
            rentalPrice:
                rentNum !== null
                    ? `₹${rentNum.toLocaleString("en-IN")}${live.rentalUnit ? ` ${live.rentalUnit}` : " / hour"}`
                    : equip.supportsRenting
                      ? EQUIPMENT_PRICE_UNAVAILABLE
                      : "Purchase only (rental not listed)",
            buyingPriceNum: buyNum,
            rentalPriceNum: rentNum,
            availabilityStatus:
                live.availabilityStatus && ["Available", "Out of Stock", "Not Confirmed"].includes(live.availabilityStatus)
                    ? live.availabilityStatus
                    : "Available",
            dealerName: String(live.dealerName || "").trim() || "Verified CHC / Agricultural Dealer",
            priceSource: String(live.source || "Verified Dealer / CHC Live Feed"),
            priceUpdatedAt: String(live.priceUpdatedAt || fetchedAtIso || "").trim() || null,
            priceDateDisplay: String(live.priceUpdatedAt || fetchedAtIso || "Live feed timestamp")
        };
    }

    const published = PUBLISHED_EQUIPMENT_PRICE_LIST[equip.id];
    if (published) {
        return {
            ...equip,
            imageUrl: String(equip.imageUrl || "").trim(),
            priceType: "Estimated",
            priceTypeBadge: "ESTIMATED PRICE",
            buyingPrice: published.buyingPriceDisplay || EQUIPMENT_PRICE_UNAVAILABLE,
            rentalPrice: published.rentalPriceDisplay || EQUIPMENT_PRICE_UNAVAILABLE,
            buyingPriceNum: published.buyingSortNum ?? null,
            rentalPriceNum: published.rentalSortNum ?? null,
            availabilityStatus: "Not Confirmed – Contact dealer / CHC",
            dealerName: `${published.priceSource} (Indicative Reference)`,
            priceSource: `${published.priceSource} · ${published.publicationDate}`,
            priceUpdatedAt: null,
            priceDateDisplay: `Published: ${published.publicationDate}`
        };
    }

    return {
        ...equip,
        imageUrl: String(equip.imageUrl || "").trim(),
        priceType: "Unavailable",
        priceTypeBadge: "Price Unavailable",
        buyingPrice: EQUIPMENT_PRICE_UNAVAILABLE,
        rentalPrice: EQUIPMENT_PRICE_UNAVAILABLE,
        buyingPriceNum: null,
        rentalPriceNum: null,
        availabilityStatus: "Not Confirmed – Contact dealer / CHC",
        dealerName: "Contact shop to confirm availability",
        priceSource: "Price information unavailable",
        priceUpdatedAt: null,
        priceDateDisplay: "Unavailable"
    };
}

/**
 * Curated Indian agricultural fertilizer reference catalogue covering all 15 primary, secondary,
 * micronutrient, and organic/biofertilizer inputs.
 * Statutory MRPs and verified/published institutional benchmark ranges are explicitly labeled;
 * unverified commercial grades remain honestly labeled as unverified.
 */
export const FERTILIZER_CATALOGUE = [
    {
        id: "fert-urea",
        fertilizerName: "Neem Coated Urea (46% N)",
        type: "Nitrogenous Fertilizer",
        mainNutrients: "Nitrogen (46% N)",
        suitableCrops: "Paddy, Wheat, Maize, Barley, Jowar, Ragi, Cotton, Sugarcane, Vegetables",
        usageInfo: "Primary source of concentrated nitrogen promoting vigorous vegetative leaf and stem growth.",
        applicationGuidance: "Apply in 2–3 split doses matched to active tillering, knee-high, or panicle stages; incorporate lightly into moist soil to minimize volatilization loss.",
        safetyPrecautions: "Keep bags sealed in a dry shaded shed; avoid direct contact with germinating seeds or standing flood runoff; keep away from children and livestock feed.",
        benefits: "Promotes rapid green vegetative canopy expansion, protein formation, and tillering; neem coating cuts nitrogen leaching.",
        recommendedQuantity: "40–80 kg / acre across split doses (deduct ~9 kg N if 50 kg basal DAP is applied; verify with Soil Health Card)",
        applicationTiming: "2–3 splits: Basal (where no DAP), 20–25 DAS early vegetative stage, 40–45 DAS active tillering, and pre-flowering",
        priceInfo: "Verified Statutory MRP: ₹266.50 per 45 kg bag (Base ₹242 + neem coating & GST)",
        priceSource: "Government of India / Ministry of Chemicals & Fertilizers (PIB Notified MRP) & ICAR/TNAU INM Guidelines"
    },
    {
        id: "fert-dap",
        fertilizerName: "DAP (Di-Ammonium Phosphate 18-46-0)",
        type: "Phosphatic & Nitrogenous Fertilizer",
        mainNutrients: "18% Nitrogen (N) + 46% Phosphorus (P₂O₅)",
        suitableCrops: "Paddy, Wheat, Maize, Groundnut, Pulses, Cotton, Sunflower, Potato, Vegetables",
        usageInfo: "High-analysis basal phosphatic fertilizer supporting strong early root development, nodulation, and flowering.",
        applicationGuidance: "Apply full recommended dose as basal dressing near the root zone at sowing or transplanting; avoid top-dressing late on alkaline soils.",
        safetyPrecautions: "Store in moisture-proof bags; wear gloves during manual broadcasting; do not store alongside flammable fuels or animal feed.",
        benefits: "Accelerates root establishment, early seedling vigor, flowering, and pod/seed setting in P-responsive soils.",
        recommendedQuantity: "25–50 kg / acre as basal application (reduce Urea dose proportionally; verify with Soil Health Card)",
        applicationTiming: "Basal dose at sowing or immediately prior to transplanting",
        priceInfo: "Verified Benchmark MRP: ₹1,350.00 per 50 kg bag (Govt. of India NBS & Special Package rate)",
        priceSource: "Government of India / Ministry of Chemicals & Fertilizers (PIB Benchmark MRP) & ICAR/TNAU INM Guidelines"
    },
    {
        id: "fert-npk",
        fertilizerName: "NPK Complex Fertilizers (12-32-16 / 10-26-26 / 19-19-19)",
        type: "Complex NPK Fertilizer",
        mainNutrients: "Balanced Nitrogen (N), Phosphorus (P₂O₅), and Potassium (K₂O)",
        suitableCrops: "Paddy, Maize, Cotton, Groundnut, Vegetables, Potato, Fruit Crops, Sugarcane",
        usageInfo: "Supplies all three primary macronutrients in uniform granules; water-soluble grades (e.g. 19-19-19) suit drip fertigation.",
        applicationGuidance: "Use granular complex grades at sowing/basal stage based on soil health card values; use water-soluble grades through drip irrigation in split schedules.",
        safetyPrecautions: "Do not mix hygroscopic water-soluble NPK with calcium nitrate in the same tank; wash hands thoroughly after handling.",
        benefits: "Provides uniform multi-nutrient balance in every granule, improving nutrient efficiency and simplifying balanced basal feeding.",
        recommendedQuantity: "Crop- and soil-specific — follow Soil Health Card or State Agricultural University / KVK recommendations",
        applicationTiming: "Basal placement for granular NPK; vegetative/fruiting splits for water-soluble drip NPK",
        priceInfo: FERTILIZER_PRICE_UNAVAILABLE,
        priceSource: "NBS-subsidized P&K grades vary by brand, NPK ratio & district MRP · ICAR / SAU Soil Health Card Guide"
    },
    {
        id: "fert-mop-potash",
        fertilizerName: "MOP — Muriate of Potash (0-0-60)",
        type: "Potassic Fertilizer",
        mainNutrients: "Potassium (60% K₂O as Potassium Chloride)",
        suitableCrops: "Paddy, Maize, Wheat, Jowar, Ragi, Sugarcane, Banana, Onion, Tomato, Cotton",
        usageInfo: "Strengthens stalk sturdiness, drought/disease tolerance, grain filling, and fruit quality.",
        applicationGuidance: "Apply at basal stage or split with nitrogen in sandy soils; prefer Sulphate of Potash (SOP) over MOP for chloride-sensitive tobacco or grape plots.",
        safetyPrecautions: "Avoid over-application in saline/sodic soils; keep stored dry as potash crystals cake under humidity.",
        benefits: "Enhances stomatal water regulation, lodging resistance, sugar/starch translocation, and fruit size/shelf life.",
        recommendedQuantity: "15–30 kg / acre (general cereal/field baseline — verify with Soil Health Card)",
        applicationTiming: "Full basal dose at sowing (or split in light sandy soils / long-duration crops)",
        priceInfo: FERTILIZER_PRICE_UNAVAILABLE,
        priceSource: "NBS-subsidized Potash rates vary by depot · ICAR & TNAU INM Schedule"
    },
    {
        id: "fert-ssp",
        fertilizerName: "SSP — Single Super Phosphate (16% P₂O₅ + 11% Sulphur)",
        type: "Phosphatic & Sulphur Fertilizer",
        mainNutrients: "16% Phosphorus (P₂O₅) + 11%–12% Sulphur (S) + 19%–21% Calcium",
        suitableCrops: "Groundnut, Sunflower, Soybean, Mustard, Sesame, Castor, Pulses, Onion, Potato",
        usageInfo: "Ideal phosphorus, sulphur, and calcium source for oilseeds and pulses, boosting oil synthesis, pod filling, and protein formation.",
        applicationGuidance: "Incorporate as basal dose during final field preparation prior to sowing.",
        safetyPrecautions: "Granulated dust-free SSP reduces inhalation irritation; wear a mask and gloves when handling powdered SSP.",
        benefits: "Supplies readily available phosphorus plus sulphur and calcium together, raising oil content in oilseeds and root nodulation in pulses.",
        recommendedQuantity: "50–100 kg / acre when used instead of DAP (verify via Soil Health Card)",
        applicationTiming: "Basal soil incorporation during final land preparation before sowing",
        priceInfo: "ESTIMATED PRICE: ₹350 – ₹450 per 50 kg bag (State cooperative / TNAU benchmark ~₹420 / bag)",
        priceSource: "NBS Market Retail Range & TNAU State Cooperative Benchmarks (2025–2026)"
    },
    {
        id: "fert-ammonium-sulphate",
        fertilizerName: "Ammonium Sulphate (20.6% N + 23% Sulphur)",
        type: "Nitrogenous & Sulphur Fertilizer",
        mainNutrients: "20.6% Ammoniacal Nitrogen (N) + 23%–24% Sulphur (S)",
        suitableCrops: "Paddy, Mustard, Soybean, Groundnut, Cotton, Sugarcane, Cabbage, Cauliflower, Onion",
        usageInfo: "Fast-acting ammoniacal nitrogen combined with soluble sulphur, ideally suited to alkaline soils and sulphur-demanding oilseed/crucifer crops.",
        applicationGuidance: "Apply as basal or early top-dressing along with light incorporation into moist root zone soil; reduces pH mildly in calcareous soils.",
        safetyPrecautions: "Avoid prolonged excess application on already acidic soils (can lower pH); store sealed away from damp floors.",
        benefits: "Corrects simultaneous nitrogen and sulphur deficiency while minimizing nitrate leaching in wet paddy and alkaline soils.",
        recommendedQuantity: "Based on crop nitrogen requirement & Soil Health Card (refer to KVK / State Agricultural University)",
        applicationTiming: "Basal or early vegetative top-dressing in moist soil",
        priceInfo: "ESTIMATED PRICE: ₹950 – ₹1,150 per 50 kg bag (Domestic producer / NBS market benchmark)",
        priceSource: "NBS Market Retail Benchmarks (FACT / GSFC Grade Reference, 2025–2026)"
    },
    {
        id: "fert-can",
        fertilizerName: "Calcium Ammonium Nitrate — CAN (25% N + Calcium)",
        type: "Nitrogenous Fertilizer",
        mainNutrients: "25%–26% Nitrogen (equal Nitrate + Ammoniacal N) + ~8% Calcium (Ca)",
        suitableCrops: "Vegetables (Tomato, Cabbage, Potato, Carrot), Fruit Crops, Wheat, Maize, Tobacco",
        usageInfo: "Neutral soil-reaction nitrogen fertilizer supplying both immediate nitrate-N and steady ammoniacal-N along with soluble calcium to strengthen cell walls and prevent blossom-end rot.",
        applicationGuidance: "Apply as side-dressing in vegetable ridges or top-dressing in neutral/mildly acidic soils without acidifying root zones.",
        safetyPrecautions: "Keep strictly cool, dry, and separated from organic oils or combustible fuel storage; wash hands cleanly after handling.",
        benefits: "Prevents soil acidification, supplies fast-acting nitrate plus sustained ammonium, and strengthens vegetable fruit firmness via Calcium.",
        recommendedQuantity: "Crop- and soil-specific — follow Soil Health Card or State Horticulture / KVK recommendations",
        applicationTiming: "Vegetative side-dressing or pre-fruiting top-dressing in irrigated ridges",
        priceInfo: FERTILIZER_PRICE_UNAVAILABLE,
        priceSource: "Commercial FCO-grade CAN bag rates vary by manufacturer & importer · ICAR / SAU Guidance"
    },
    {
        id: "fert-zinc-sulphate",
        fertilizerName: "Zinc Sulphate (21% Heptahydrate / 33% Monohydrate)",
        type: "Micronutrient Fertilizer",
        mainNutrients: "Zinc (21% Zn Heptahydrate or 33% Zn Monohydrate) + Sulphur (10%–15% S)",
        suitableCrops: "Paddy (Khaira zinc deficiency), Maize, Wheat, Citrus, Mango, Banana, Guava, Pomegranate",
        usageInfo: "Corrects zinc deficiency causing leaf interveinal chlorosis, rusty brown spots in paddy, and stunted internodes.",
        applicationGuidance: "Soil apply Zinc Sulphate mixed with dry sand or enriched FYM separately from phosphatic fertilizers (DAP/SSP), OR spray 0.5% neutralized solution on foliage when deficiency appears.",
        safetyPrecautions: "Never mix Zinc Sulphate directly in the same bag/tank with DAP/SSP (forms insoluble zinc phosphate); wear protective eyewear during foliar sprays.",
        benefits: "Prevents Khaira disease in paddy, restores green chlorophyll leaf area, and boosts auxin hormone activity and grain filling.",
        recommendedQuantity: "~10 kg / acre soil broadcast with dry sand/FYM (or 0.5% foliar spray if deficient; per TNAU/ICAR baseline)",
        applicationTiming: "Basal before transplanting/sowing, or early foliar spray upon leaf chlorosis symptoms",
        priceInfo: "ESTIMATED PRICE: ₹20 – ₹30 / kg (21% Bulk 25–50 kg) | ₹45 – ₹60 / kg (33% Bulk) · 1–5 kg packs ₹35 – ₹90 / kg",
        priceSource: "FCO-Approved Agricultural Micronutrient Market Benchmarks & TNAU Schedule (2025–2026)"
    },
    {
        id: "fert-boron",
        fertilizerName: "Boron Fertilizers (Boron 20% Solubor / Borax 14.5% / Boron Liquid 10%)",
        type: "Micronutrient Fertilizer",
        mainNutrients: "Water-Soluble Boron (20% B Disodium Octaborate, 10.5%–14.5% Borax, or 10% Liquid Ethanolamine)",
        suitableCrops: "Cauliflower (browning), Sunflower, Groundnut (hollow heart), Cotton, Tomato, Mango, Guava, Pomegranate",
        usageInfo: "Essential micronutrient governing pollen germination, flowering retention, hollow-stem prevention in brassicas, and crack-free fruit setting.",
        applicationGuidance: "Apply at trace soil doses based on soil test or as dilute 0.1%–0.2% foliar spray at pre-bloom / fruit-set stages.",
        safetyPrecautions: "Narrow margin between deficiency and Boron toxicity—never exceed recommended concentration; store away from children and livestock feed.",
        benefits: "Improves pollen viability, prevents flower/boll shedding and hollow heart in groundnut/crucifers, and reduces fruit cracking.",
        recommendedQuantity: "Soil-test dependent (~1–2 kg/acre Boron 20% or 0.1%–0.2% foliar spray; verify exact crop rate via KVK)",
        applicationTiming: "Basal in deficient sandy/calcareous soils or foliar spray at pre-bloom / early fruit set",
        priceInfo: "ESTIMATED PRICE: ₹120 – ₹300 / kg (Boron 20% powder) | ₹150 – ₹250 / litre (Boron 10% liquid)",
        priceSource: "FCO Agricultural Boron Market Range (IFFCO / Commercial Dealer Benchmarks, 2025–2026)"
    },
    {
        id: "fert-organic-manure",
        fertilizerName: "Organic Manure (Well-Decomposed FYM & City/Agro Manure)",
        type: "Organic Fertilizer",
        mainNutrients: "Organic Carbon (14%–20%), Slow-Release N-P-K & Trace Soil Conditioners",
        suitableCrops: "All cereals, pulses, oilseeds, vegetables, cotton, sugarcane, and orchard crops",
        usageInfo: "Builds long-term soil structure, aeration, moisture retention, and beneficial rhizosphere microbe populations.",
        applicationGuidance: "Incorporate fully cured Farm Yard Manure (FYM) uniformly into topsoil 15–20 days prior to sowing or around fruit tree basins.",
        safetyPrecautions: "Ensure manure is fully decomposed (cool, earthy smell) to avoid termite attraction, nitrogen lock-up, or weed seed infestation.",
        benefits: "Increases soil organic carbon, water-holding capacity, cation-exchange buffering, and earthworm/microbial activity.",
        recommendedQuantity: "1–2 tonnes / acre general field baseline (up to 4 tonnes/acre in intensive vegetables per ICAR/TNAU INM)",
        applicationTiming: "During final ploughing / pit filling 15–20 days prior to sowing or monsoon planting",
        priceInfo: FERTILIZER_PRICE_UNAVAILABLE,
        priceSource: "Local FYM / FPO rates vary regionally · ICAR & TNAU Integrated Nutrient Management Guide"
    },
    {
        id: "fert-vermicompost",
        fertilizerName: "Vermicompost (FCO Grade Earthworm-Digested Manure)",
        type: "Organic Fertilizer",
        mainNutrients: "Humus, Organic Carbon (18%–25%), Bioavailable N-P-K, Micronutrients & Plant Growth Microbes",
        suitableCrops: "Vegetables (Tomato, Chilli, Potato, Onion, Cucurbits), Fruits (Banana, Papaya, Mango, Guava), Nursery Beds",
        usageInfo: "Rich biologically active organic fertilizer enhancing seedling vigour, nutrient-use efficiency, and disease resilience.",
        applicationGuidance: "Broadcast uniformly during final ploughing or mix into sowing furrows / orchard basins / nursery pro-trays.",
        safetyPrecautions: "Check FCO grade compliance on packed bags (moisture 15%–25%, neutral pH, free of glass/plastics); store out of harsh midday sun.",
        benefits: "Supplies gentle, readily absorbable humus, growth-promoting enzymes, and beneficial microbes without root-burn risk.",
        recommendedQuantity: "1–2 tonnes (1,000–2,000 kg) / acre field incorporation, or 2–5 kg per fruit tree basin (ICAR/TNAU baseline)",
        applicationTiming: "During final field preparation before sowing/transplanting, or nursery bed preparation",
        priceInfo: "ESTIMATED PRICE: ₹7 – ₹12 / kg (Bulk 40–50 kg agricultural bag) | ₹20 – ₹60 / kg (1–5 kg retail pouch)",
        priceSource: "FCO-Grade Vermicompost Wholesale Benchmarks & TNAU INM Guidelines (2025–2026)"
    },
    {
        id: "fert-compost-prom",
        fertilizerName: "Compost & PROM (Phosphate-Rich Organic Manure)",
        type: "Compost",
        mainNutrients: "Stabilized Organic Matter + Rock-Phosphate Derived Phosphorus (10.4% P₂O₅ in PROM)",
        suitableCrops: "Paddy, Wheat, Pulses, Sugarcane, Soybeans, Vegetables, Fruit Orchards",
        usageInfo: "Slow-release organic phosphorus and carbon soil conditioner suitable for alkaline and organic-certified farms.",
        applicationGuidance: "Apply at land preparation alongside basal soil tillage; combine with PSB biofertilizer for faster P mobilization.",
        safetyPrecautions: "Verify FCO quality compliance on city/farm compost bags to avoid heavy-metal or plastic contamination.",
        benefits: "Prevents phosphorus fixation in calcareous/alkaline soils while steadily enriching organic carbon.",
        recommendedQuantity: "Follow Soil Health Card / FCO-grade product & KVK guidelines",
        applicationTiming: "Basal incorporation during land preparation prior to sowing",
        priceInfo: FERTILIZER_PRICE_UNAVAILABLE,
        priceSource: "Check local FCO-certified compost & PROM supplier rate · ICAR Organic Input Guidelines"
    },
    {
        id: "fert-biofertilizer",
        fertilizerName: "Biofertilizers (Rhizobium, Azospirillum, Azotobacter & PSB)",
        type: "Biofertilizer",
        mainNutrients: "Live Nitrogen-Fixing & Phosphate-Solubilizing Microorganisms",
        suitableCrops: "Rhizobium for Pulses & Groundnut; Azospirillum/Azotobacter for Paddy, Maize, Ragi, Jowar & Vegetables; PSB for all crops",
        usageInfo: "Biological seed/soil inoculant that fixes atmospheric nitrogen or unlocks soil-bound phosphorus naturally.",
        applicationGuidance: "Mix gently as a slurry onto seeds just before shade-drying and sowing, or apply enriched compost at field moisture.",
        safetyPrecautions: "NEVER mix live biofertilizers directly with chemical fungicides, copper sprays, or hot fertilizers; store in a cool dark place before expiry date.",
        benefits: "Supplements 15%–25% of crop nitrogen or insoluble phosphate naturally at low input cost while preserving soil biota.",
        recommendedQuantity: "Use standardized SAU / KVK seed treatment or soil application packet dose per acre",
        applicationTiming: "Seed treatment immediately prior to sowing, or seedling root-dip / soil application at transplanting",
        priceInfo: FERTILIZER_PRICE_UNAVAILABLE,
        priceSource: "Check KVK / SAU Biofertilizer Lab / RSK counter rate · ICAR Microbial Inoculant Guide"
    },
    {
        id: "fert-neem-cake",
        fertilizerName: "Neem Cake (De-Oiled Neem Kernel Organic Manure)",
        type: "Organic Fertilizer",
        mainNutrients: "Organic N (2%–5%), P (0.5%–1%), K (1%–2%), Azadirachtin & Natural Nitrification Inhibitors",
        suitableCrops: "Banana, Tomato, Brinjal, Chilli, Onion, Potato, Pomegranate, Sugarcane, Groundnut",
        usageInfo: "Dual-purpose organic soil amendment that slows nitrogen leaching loss while suppressing soil nematodes, grubs, and soil-borne pathogens.",
        applicationGuidance: "Mix uniformly into moist soil during last ploughing or basal furrow placement around vegetable/banana root zones.",
        safetyPrecautions: "Mix uniformly with moist soil; avoid heavy surface piles touching tender collar stems; keep stored away from livestock fodder.",
        benefits: "Reduces soil-borne root-knot nematodes and white grubs while acting as a slow-release organic manure.",
        recommendedQuantity: "~80–100 kg / acre (200–250 kg / ha) basal furrow or basin incorporation",
        applicationTiming: "Basal incorporation during last ploughing or transplanting pit preparation",
        priceInfo: "ESTIMATED PRICE: ₹16 – ₹25 / kg (Bulk 25–50 kg agro bag) | ₹30 – ₹60 / kg (1–5 kg pouch)",
        priceSource: "FCO Agricultural Organic Input Market Benchmarks & ICAR-IIHR Guidelines (2025–2026)"
    },
    {
        id: "fert-micronutrient",
        fertilizerName: "Micronutrient Mixtures (Zn-B-Fe-Mn-Cu FCO & Chelated Grades)",
        type: "Micronutrient Fertilizer",
        mainNutrients: "Balanced State-Notified Zinc (Zn), Boron (B), Iron (Fe), Manganese (Mn), Copper (Cu), Molybdenum (Mo)",
        suitableCrops: "Citrus, Pomegranate, Mango, Banana, Tomato, Chilli, Grapes, Paddy, Maize",
        usageInfo: "Multi-element corrective mixture preventing compound hidden hunger during peak flowering and fruit enlargement stages.",
        applicationGuidance: "Select FCO state-notified crop mixture (foliar Grade-II/IV or soil Grade-I/III) per soil test; spray during cool morning/evening hours.",
        safetyPrecautions: "Never mix multiple trace sprays with incompatible alkaline pesticides; perform a small jar test before tank mixing.",
        benefits: "Corrects multi-micronutrient deficiencies simultaneously, improving leaf chlorophyll, fruit set, and produce quality.",
        recommendedQuantity: "Soil-test and crop-grade specific — follow State FCO Notification & KVK advisory",
        applicationTiming: "Pre-flowering vegetative growth or active fruit development (cool morning/evening hours)",
        priceInfo: FERTILIZER_PRICE_UNAVAILABLE,
        priceSource: "Check FCO-approved dealer packet MRP · State Agriculture Department / ICAR Guide"
    }
];
