// Geospatial math and verifiable Indian city/district/PIN centroid lookup
// Used strictly for distance calculation & manual location fallback when browser GPS is unavailable.

export const isValidCoordinates = (lat, lng) => {
    const numLat = Number(lat)
    const numLng = Number(lng)
    if (!Number.isFinite(numLat) || !Number.isFinite(numLng)) return false
    return numLat >= -90 && numLat <= 90 && numLng >= -180 && numLng <= 180
}

export const toGeoPoint = (lat, lng) => {
    if (!isValidCoordinates(lat, lng)) return undefined
    return {
        type: 'Point',
        coordinates: [Number(lng), Number(lat)]
    }
}

export const haversineDistanceKm = (lat1, lng1, lat2, lng2) => {
    if (!isValidCoordinates(lat1, lng1) || !isValidCoordinates(lat2, lng2)) return null
    const toRad = (deg) => (Number(deg) * Math.PI) / 180
    const R = 6371
    const dLat = toRad(Number(lat2) - Number(lat1))
    const dLng = toRad(Number(lng2) - Number(lng1))
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRad(lat1)) *
            Math.cos(toRad(lat2)) *
            Math.sin(dLng / 2) *
            Math.sin(dLng / 2)
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
    return Number((R * c).toFixed(2))
}

export const parseExperienceYears = (experienceStr, experienceYears) => {
    if (typeof experienceYears === 'number' && Number.isFinite(experienceYears) && experienceYears >= 0) {
        return experienceYears
    }
    const match = String(experienceStr || '').match(/(\d+(\.\d+)?)/)
    return match ? Number(match[1]) : 0
}

import { escapeRegex } from './pagination.js'
import { KNOWN_PINCODES } from './indiaPincodeData.js'

// Canonical Indian city / district name aliases (bidirectional lookup on lowercased input)
export const CITY_ALIAS_GROUPS = [
    ['anandpur sahib', 'sri anandpur sahib', 'anandpur', 'sri anandpur'],
    ['rupnagar', 'ropar'],
    ['chandigarh', 'tricity'],
    ['gurugram', 'gurgaon'],
    ['mohali', 'sahibzada ajit singh nagar', 'sas nagar'],
    ['bengaluru', 'bangalore', 'bengaluru urban'],
    ['new delhi', 'delhi', 'central delhi', 'south delhi'],
    ['tanda', 'kangra'],
    ['nerchowk', 'mandi'],
    ['nahan', 'sirmaur'],
    ['baru sahib', 'rajgarh', 'sirmaur', 'sirmour'],
    ['paonta sahib', 'sirmaur'],
    ['prayagraj', 'allahabad'],
    ['varanasi', 'banaras', 'kashi'],
    ['thiruvananthapuram', 'trivandrum'],
    ['kochi', 'cochin', 'ernakulam'],
    ['kozhikode', 'calicut'],
    ['mumbai', 'bombay'],
    ['kolkata', 'calcutta'],
    ['chennai', 'madras'],
    ['vadodara', 'baroda'],
    ['visakhapatnam', 'vizag'],
    ['puducherry', 'pondicherry'],
    ['panaji', 'panjim', 'bambolim'],
    ['guwahati', 'gauhati'],
    ['noida', 'greater noida', 'gautam buddha nagar'],
    ['port blair', 'sri vijaya puram'],
    ['shimla', 'simla'],
    ['dharamshala', 'dharamsala'],
    ['haldwani', 'nainital'],
    ['mangalagiri', 'guntur'],
    ['burla', 'sambalpur'],
    ['bibinagar', 'hyderabad']
]

export const expandCitySearchTerms = (rawCity = '') => {
    const clean = String(rawCity || '').trim().toLowerCase()
    if (!clean) return []
    const terms = new Set([clean])
    for (const group of CITY_ALIAS_GROUPS) {
        if (group.some(alias => alias === clean || alias.includes(clean) || clean.includes(alias))) {
            group.forEach(alias => terms.add(alias))
        }
    }
    return [...terms]
}

export const buildCitySearchRegex = (rawCity = '') => {
    const terms = expandCitySearchTerms(rawCity)
    if (terms.length === 0) return null
    return new RegExp(terms.map(escapeRegex).join('|'), 'i')
}

// Reference coordinates for Indian cities, districts, and PIN prefixes across all 36 States & UTs,
// prioritizing Punjab, Himachal Pradesh, Chandigarh, Haryana, Delhi, J&K, Rajasthan, UP, Uttarakhand.
export const INDIA_LOCATION_CENTROIDS = [
    // Chandigarh
    { city: 'chandigarh', district: 'chandigarh', state: 'chandigarh', pins: ['1600'], lat: 30.7333, lng: 76.7794 },
    // Punjab
    { city: 'mohali', district: 'sahibzada ajit singh nagar', state: 'punjab', pins: ['16005', '16006', '1403'], lat: 30.7046, lng: 76.7179 },
    { city: 'sahibzada ajit singh nagar', district: 'sahibzada ajit singh nagar', state: 'punjab', pins: ['16006'], lat: 30.7046, lng: 76.7179 },
    { city: 'ludhiana', district: 'ludhiana', state: 'punjab', pins: ['1410'], lat: 30.9010, lng: 75.8573 },
    { city: 'amritsar', district: 'amritsar', state: 'punjab', pins: ['1430'], lat: 31.6340, lng: 74.8723 },
    { city: 'jalandhar', district: 'jalandhar', state: 'punjab', pins: ['1440'], lat: 31.3260, lng: 75.5762 },
    { city: 'patiala', district: 'patiala', state: 'punjab', pins: ['1470'], lat: 30.3398, lng: 76.3869 },
    { city: 'bathinda', district: 'bathinda', state: 'punjab', pins: ['1510'], lat: 30.2110, lng: 74.9455 },
    { city: 'faridkot', district: 'faridkot', state: 'punjab', pins: ['1512'], lat: 30.6774, lng: 74.7539 },
    { city: 'hoshiarpur', district: 'hoshiarpur', state: 'punjab', pins: ['1460'], lat: 31.5143, lng: 75.9115 },
    { city: 'pathankot', district: 'pathankot', state: 'punjab', pins: ['1450'], lat: 32.2643, lng: 75.6421 },
    { city: 'moga', district: 'moga', state: 'punjab', pins: ['1420'], lat: 30.8230, lng: 75.1734 },
    { city: 'sangrur', district: 'sangrur', state: 'punjab', pins: ['1480'], lat: 30.2458, lng: 75.8421 },
    { city: 'gurdaspur', district: 'gurdaspur', state: 'punjab', pins: ['1435'], lat: 32.0419, lng: 75.4053 },
    { city: 'kapurthala', district: 'kapurthala', state: 'punjab', pins: ['1446'], lat: 31.3792, lng: 75.3806 },
    { city: 'ferozepur', district: 'ferozepur', state: 'punjab', pins: ['1520'], lat: 30.9257, lng: 74.6131 },
    { city: 'rupnagar', district: 'rupnagar', state: 'punjab', pins: ['1400'], lat: 30.9664, lng: 76.5331 },
    { city: 'anandpur sahib', district: 'rupnagar', state: 'punjab', pins: ['140118', '140119', '1401'], lat: 31.2384, lng: 76.4984 },
    { city: 'sri anandpur sahib', district: 'rupnagar', state: 'punjab', pins: ['140118', '140119', '1401'], lat: 31.2384, lng: 76.4984 },
    { city: 'nangal', district: 'rupnagar', state: 'punjab', pins: ['140124', '140126'], lat: 31.3650, lng: 76.3780 },
    // Himachal Pradesh
    { city: 'shimla', district: 'shimla', state: 'himachal pradesh', pins: ['1710'], lat: 31.1048, lng: 77.1734 },
    { city: 'bilaspur', district: 'bilaspur', state: 'himachal pradesh', pins: ['1740'], lat: 31.3414, lng: 76.7621 },
    { city: 'dharamshala', district: 'kangra', state: 'himachal pradesh', pins: ['1762'], lat: 32.2190, lng: 76.3234 },
    { city: 'tanda', district: 'kangra', state: 'himachal pradesh', pins: ['1760'], lat: 32.0998, lng: 76.3007 },
    { city: 'kangra', district: 'kangra', state: 'himachal pradesh', pins: ['1760'], lat: 32.0998, lng: 76.2691 },
    { city: 'mandi', district: 'mandi', state: 'himachal pradesh', pins: ['1750'], lat: 31.7088, lng: 76.9320 },
    { city: 'nerchowk', district: 'mandi', state: 'himachal pradesh', pins: ['175008'], lat: 31.6085, lng: 76.9158 },
    { city: 'kullu', district: 'kullu', state: 'himachal pradesh', pins: ['1751'], lat: 31.9579, lng: 77.1095 },
    { city: 'solan', district: 'solan', state: 'himachal pradesh', pins: ['1732'], lat: 30.9045, lng: 77.0967 },
    { city: 'nahan', district: 'sirmaur', state: 'himachal pradesh', pins: ['1730'], lat: 30.5596, lng: 77.2958 },
    { city: 'baru sahib', district: 'sirmaur', state: 'himachal pradesh', pins: ['173101', '1731'], lat: 30.7550, lng: 77.2950 },
    { city: 'rajgarh', district: 'sirmaur', state: 'himachal pradesh', pins: ['173101'], lat: 30.8523, lng: 77.3032 },
    { city: 'paonta sahib', district: 'sirmaur', state: 'himachal pradesh', pins: ['173025'], lat: 30.4438, lng: 77.6206 },
    { city: 'sarahan', district: 'sirmaur', state: 'himachal pradesh', pins: ['173023'], lat: 30.7486, lng: 77.2100 },
    { city: 'una', district: 'una', state: 'himachal pradesh', pins: ['1743'], lat: 31.4685, lng: 76.2708 },
    { city: 'hamirpur', district: 'hamirpur', state: 'himachal pradesh', pins: ['1770'], lat: 31.6862, lng: 76.5213 },
    { city: 'chamba', district: 'chamba', state: 'himachal pradesh', pins: ['1763'], lat: 32.5534, lng: 76.1258 },
    // Haryana & Delhi
    { city: 'new delhi', district: 'new delhi', state: 'delhi', pins: ['1100'], lat: 28.6139, lng: 77.2090 },
    { city: 'delhi', district: 'central delhi', state: 'delhi', pins: ['1100'], lat: 28.6139, lng: 77.2090 },
    { city: 'gurugram', district: 'gurugram', state: 'haryana', pins: ['1220'], lat: 28.4595, lng: 77.0266 },
    { city: 'rohtak', district: 'rohtak', state: 'haryana', pins: ['1240'], lat: 28.8955, lng: 76.6066 },
    { city: 'karnal', district: 'karnal', state: 'haryana', pins: ['1320'], lat: 29.6857, lng: 76.9905 },
    { city: 'faridabad', district: 'faridabad', state: 'haryana', pins: ['1210'], lat: 28.4089, lng: 77.3178 },
    { city: 'panchkula', district: 'panchkula', state: 'haryana', pins: ['1341'], lat: 30.6942, lng: 76.8606 },
    { city: 'ambala', district: 'ambala', state: 'haryana', pins: ['1340', '1330'], lat: 30.3782, lng: 76.7767 },
    { city: 'hisar', district: 'hisar', state: 'haryana', pins: ['1250'], lat: 29.1492, lng: 75.7217 },
    { city: 'panipat', district: 'panipat', state: 'haryana', pins: ['1321'], lat: 29.3909, lng: 76.9635 },
    { city: 'sonipat', district: 'sonipat', state: 'haryana', pins: ['1310'], lat: 28.9931, lng: 77.0151 },
    // Jammu & Kashmir & Ladakh
    { city: 'srinagar', district: 'srinagar', state: 'jammu and kashmir', pins: ['1900'], lat: 34.0837, lng: 74.7973 },
    { city: 'jammu', district: 'jammu', state: 'jammu and kashmir', pins: ['1800'], lat: 32.7266, lng: 74.8570 },
    { city: 'leh', district: 'leh', state: 'ladakh', pins: ['1941'], lat: 34.1526, lng: 77.5771 },
    { city: 'kargil', district: 'kargil', state: 'ladakh', pins: ['194103'], lat: 34.5539, lng: 76.1349 },
    // Uttarakhand, Rajasthan, UP
    { city: 'dehradun', district: 'dehradun', state: 'uttarakhand', pins: ['2480'], lat: 30.3165, lng: 78.0322 },
    { city: 'rishikesh', district: 'dehradun', state: 'uttarakhand', pins: ['2492'], lat: 30.0869, lng: 78.2676 },
    { city: 'haldwani', district: 'nainital', state: 'uttarakhand', pins: ['2631'], lat: 29.2183, lng: 79.5130 },
    { city: 'haridwar', district: 'haridwar', state: 'uttarakhand', pins: ['2494'], lat: 29.9457, lng: 78.1642 },
    { city: 'jaipur', district: 'jaipur', state: 'rajasthan', pins: ['3020'], lat: 26.9124, lng: 75.7873 },
    { city: 'jodhpur', district: 'jodhpur', state: 'rajasthan', pins: ['3420'], lat: 26.2389, lng: 73.0243 },
    { city: 'udaipur', district: 'udaipur', state: 'rajasthan', pins: ['3130'], lat: 24.5854, lng: 73.7125 },
    { city: 'kota', district: 'kota', state: 'rajasthan', pins: ['3240'], lat: 25.2138, lng: 75.8648 },
    { city: 'bikaner', district: 'bikaner', state: 'rajasthan', pins: ['3340'], lat: 28.0229, lng: 73.3119 },
    { city: 'ajmer', district: 'ajmer', state: 'rajasthan', pins: ['3050'], lat: 26.4499, lng: 74.6399 },
    { city: 'lucknow', district: 'lucknow', state: 'uttar pradesh', pins: ['2260'], lat: 26.8467, lng: 80.9462 },
    { city: 'kanpur', district: 'kanpur nagar', state: 'uttar pradesh', pins: ['2080'], lat: 26.4499, lng: 80.3319 },
    { city: 'varanasi', district: 'varanasi', state: 'uttar pradesh', pins: ['2210'], lat: 25.3176, lng: 82.9739 },
    { city: 'agra', district: 'agra', state: 'uttar pradesh', pins: ['2820'], lat: 27.1767, lng: 78.0081 },
    { city: 'prayagraj', district: 'prayagraj', state: 'uttar pradesh', pins: ['2110'], lat: 25.4358, lng: 81.8463 },
    { city: 'meerut', district: 'meerut', state: 'uttar pradesh', pins: ['2500'], lat: 28.9845, lng: 77.7064 },
    { city: 'gorakhpur', district: 'gorakhpur', state: 'uttar pradesh', pins: ['2730'], lat: 26.7606, lng: 83.3732 },
    { city: 'noida', district: 'gautam buddha nagar', state: 'uttar pradesh', pins: ['2013'], lat: 28.5355, lng: 77.3910 },
    { city: 'jhansi', district: 'jhansi', state: 'uttar pradesh', pins: ['2840'], lat: 25.4484, lng: 78.5685 },
    // West, Central & South India
    { city: 'ahmedabad', district: 'ahmedabad', state: 'gujarat', pins: ['3800'], lat: 23.0225, lng: 72.5714 },
    { city: 'rajkot', district: 'rajkot', state: 'gujarat', pins: ['3600'], lat: 22.3039, lng: 70.8022 },
    { city: 'vadodara', district: 'vadodara', state: 'gujarat', pins: ['3900'], lat: 22.3072, lng: 73.1812 },
    { city: 'surat', district: 'surat', state: 'gujarat', pins: ['3950'], lat: 21.1702, lng: 72.8311 },
    { city: 'panaji', district: 'north goa', state: 'goa', pins: ['4030'], lat: 15.4909, lng: 73.8278 },
    { city: 'margao', district: 'south goa', state: 'goa', pins: ['4036'], lat: 15.2832, lng: 73.9862 },
    { city: 'mumbai', district: 'mumbai', state: 'maharashtra', pins: ['4000'], lat: 19.0760, lng: 72.8777 },
    { city: 'pune', district: 'pune', state: 'maharashtra', pins: ['4110'], lat: 18.5204, lng: 73.8567 },
    { city: 'nagpur', district: 'nagpur', state: 'maharashtra', pins: ['4400'], lat: 21.1458, lng: 79.0882 },
    { city: 'bhopal', district: 'bhopal', state: 'madhya pradesh', pins: ['4620'], lat: 23.2599, lng: 77.4126 },
    { city: 'indore', district: 'indore', state: 'madhya pradesh', pins: ['4520'], lat: 22.7196, lng: 75.8577 },
    { city: 'jabalpur', district: 'jabalpur', state: 'madhya pradesh', pins: ['4820'], lat: 23.1815, lng: 79.9864 },
    { city: 'gwalior', district: 'gwalior', state: 'madhya pradesh', pins: ['4740'], lat: 26.2183, lng: 78.1828 },
    { city: 'raipur', district: 'raipur', state: 'chhattisgarh', pins: ['4920'], lat: 21.2514, lng: 81.6296 },
    { city: 'bengaluru', district: 'bengaluru urban', state: 'karnataka', pins: ['5600'], lat: 12.9716, lng: 77.5946 },
    { city: 'mysuru', district: 'mysuru', state: 'karnataka', pins: ['5700'], lat: 12.2958, lng: 76.6394 },
    { city: 'hubballi', district: 'dharwad', state: 'karnataka', pins: ['5800'], lat: 15.3647, lng: 75.1240 },
    { city: 'thiruvananthapuram', district: 'thiruvananthapuram', state: 'kerala', pins: ['6950'], lat: 8.5241, lng: 76.9366 },
    { city: 'kozhikode', district: 'kozhikode', state: 'kerala', pins: ['6730'], lat: 11.2588, lng: 75.7804 },
    { city: 'kochi', district: 'ernakulam', state: 'kerala', pins: ['6820', '6835'], lat: 9.9312, lng: 76.2673 },
    { city: 'thrissur', district: 'thrissur', state: 'kerala', pins: ['6800'], lat: 10.5276, lng: 76.2144 },
    { city: 'chennai', district: 'chennai', state: 'tamil nadu', pins: ['6000'], lat: 13.0827, lng: 80.2707 },
    { city: 'vellore', district: 'vellore', state: 'tamil nadu', pins: ['6320'], lat: 12.9165, lng: 79.1325 },
    { city: 'madurai', district: 'madurai', state: 'tamil nadu', pins: ['6250'], lat: 9.9252, lng: 78.1198 },
    { city: 'coimbatore', district: 'coimbatore', state: 'tamil nadu', pins: ['6410'], lat: 11.0168, lng: 76.9558 },
    { city: 'puducherry', district: 'puducherry', state: 'puducherry', pins: ['6050'], lat: 11.9416, lng: 79.8083 },
    { city: 'hyderabad', district: 'hyderabad', state: 'telangana', pins: ['5000'], lat: 17.3850, lng: 78.4867 },
    { city: 'secunderabad', district: 'hyderabad', state: 'telangana', pins: ['5000'], lat: 17.4399, lng: 78.4983 },
    { city: 'warangal', district: 'warangal', state: 'telangana', pins: ['5060'], lat: 17.9689, lng: 79.5941 },
    { city: 'visakhapatnam', district: 'visakhapatnam', state: 'andhra pradesh', pins: ['5300'], lat: 17.6868, lng: 83.2185 },
    { city: 'vijayawada', district: 'ntr', state: 'andhra pradesh', pins: ['5200'], lat: 16.5062, lng: 80.6480 },
    { city: 'mangalagiri', district: 'guntur', state: 'andhra pradesh', pins: ['5225'], lat: 16.4307, lng: 80.5525 },
    { city: 'tirupati', district: 'tirupati', state: 'andhra pradesh', pins: ['5175'], lat: 13.6288, lng: 79.4192 },
    // East & Northeast India & Islands
    { city: 'kolkata', district: 'kolkata', state: 'west bengal', pins: ['7000'], lat: 22.5726, lng: 88.3639 },
    { city: 'siliguri', district: 'darjeeling', state: 'west bengal', pins: ['7340'], lat: 26.7271, lng: 88.3953 },
    { city: 'kalyani', district: 'nadia', state: 'west bengal', pins: ['7412'], lat: 22.9751, lng: 88.4345 },
    { city: 'bhubaneswar', district: 'khordha', state: 'odisha', pins: ['7510'], lat: 20.2961, lng: 85.8245 },
    { city: 'cuttack', district: 'cuttack', state: 'odisha', pins: ['7530'], lat: 20.4625, lng: 85.8830 },
    { city: 'sambalpur', district: 'sambalpur', state: 'odisha', pins: ['7680'], lat: 21.4669, lng: 83.9812 },
    { city: 'patna', district: 'patna', state: 'bihar', pins: ['8000', '8015'], lat: 25.5941, lng: 85.1376 },
    { city: 'darbhanga', district: 'darbhanga', state: 'bihar', pins: ['8460'], lat: 26.1542, lng: 85.8918 },
    { city: 'muzaffarpur', district: 'muzaffarpur', state: 'bihar', pins: ['8420'], lat: 26.1197, lng: 85.3910 },
    { city: 'ranchi', district: 'ranchi', state: 'jharkhand', pins: ['8340'], lat: 23.3441, lng: 85.3096 },
    { city: 'deoghar', district: 'deoghar', state: 'jharkhand', pins: ['8141'], lat: 24.4852, lng: 86.6947 },
    { city: 'jamshedpur', district: 'east singhbhum', state: 'jharkhand', pins: ['8310'], lat: 22.8046, lng: 86.2029 },
    { city: 'guwahati', district: 'kamrup metropolitan', state: 'assam', pins: ['7810'], lat: 26.1445, lng: 91.7362 },
    { city: 'dibrugarh', district: 'dibrugarh', state: 'assam', pins: ['7860'], lat: 27.4728, lng: 94.9120 },
    { city: 'silchar', district: 'cachar', state: 'assam', pins: ['7880'], lat: 24.8333, lng: 92.7789 },
    { city: 'itanagar', district: 'papum pare', state: 'arunachal pradesh', pins: ['7911'], lat: 27.0844, lng: 93.6053 },
    { city: 'imphal', district: 'imphal west', state: 'manipur', pins: ['7950'], lat: 24.8170, lng: 93.9368 },
    { city: 'shillong', district: 'east khasi hills', state: 'meghalaya', pins: ['7930'], lat: 25.5788, lng: 91.8933 },
    { city: 'aizawl', district: 'aizawl', state: 'mizoram', pins: ['7960'], lat: 23.7271, lng: 92.7176 },
    { city: 'kohima', district: 'kohima', state: 'nagaland', pins: ['7970'], lat: 25.6751, lng: 94.1086 },
    { city: 'dimapur', district: 'dimapur', state: 'nagaland', pins: ['7971'], lat: 25.9091, lng: 93.7266 },
    { city: 'gangtok', district: 'gangtok', state: 'sikkim', pins: ['7371'], lat: 27.3314, lng: 88.6138 },
    { city: 'agartala', district: 'west tripura', state: 'tripura', pins: ['7990'], lat: 23.8315, lng: 91.2868 },
    { city: 'port blair', district: 'south andaman', state: 'andaman and nicobar islands', pins: ['7441'], lat: 11.6234, lng: 92.7265 },
    { city: 'silvassa', district: 'dadra and nagar haveli', state: 'dadra and nagar haveli and daman and diu', pins: ['3962'], lat: 20.2763, lng: 73.0083 },
    { city: 'daman', district: 'daman', state: 'dadra and nagar haveli and daman and diu', pins: ['39621'], lat: 20.3974, lng: 72.8328 },
    { city: 'kavaratti', district: 'lakshadweep', state: 'lakshadweep', pins: ['6825'], lat: 10.5593, lng: 72.6358 }
]

export const resolveIndiaLocationQuery = ({ city, district, state, pinCode } = {}) => {
    const cleanPin = String(pinCode || '').trim()
    const cleanCity = String(city || '').trim().toLowerCase()
    const cleanDistrict = String(district || '').trim().toLowerCase()
    const cleanState = String(state || '').trim().toLowerCase()

    if (cleanPin) {
        if (KNOWN_PINCODES && KNOWN_PINCODES[cleanPin]) {
            const hit = KNOWN_PINCODES[cleanPin]
            return { lat: hit.lat, lng: hit.lng, matchedLabel: (hit.city || hit.locality).toLowerCase() }
        }
        const byPin = INDIA_LOCATION_CENTROIDS.find(entry =>
            entry.pins.some(prefix => cleanPin.startsWith(prefix))
        )
        if (byPin) return { lat: byPin.lat, lng: byPin.lng, matchedLabel: byPin.city }
    }

    if (cleanCity) {
        const cityTerms = expandCitySearchTerms(cleanCity)
        const byCity = INDIA_LOCATION_CENTROIDS.find(entry =>
            cityTerms.some(term => entry.city === term || entry.city.includes(term) || term.includes(entry.city))
        )
        if (byCity) return { lat: byCity.lat, lng: byCity.lng, matchedLabel: byCity.city }
    }

    if (cleanDistrict) {
        const districtTerms = expandCitySearchTerms(cleanDistrict)
        const byDistrict = INDIA_LOCATION_CENTROIDS.find(entry =>
            districtTerms.some(term => entry.district === term || entry.district.includes(term))
        )
        if (byDistrict) return { lat: byDistrict.lat, lng: byDistrict.lng, matchedLabel: byDistrict.district }
    }

    if (cleanState) {
        const byState = INDIA_LOCATION_CENTROIDS.find(entry => entry.state === cleanState)
        if (byState) return { lat: byState.lat, lng: byState.lng, matchedLabel: byState.state }
    }

    return null
}
