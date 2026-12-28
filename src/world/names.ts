/** Real names of the areas and places on the map, at their real positions. Brand names are changed on purpose. */
export const AREAS: [string, string, number, number, number][] = [
  // name, Hindi, x, z, radius in metres used to say which area you are in
  ['Rajeev Gandhi Nagar', 'राजीव गांधी नगर', 90, 20, 330], ['New Rajeev Gandhi Nagar', 'न्यू राजीव गांधी नगर', 60, -960, 260], ['Indra Vihar', 'इंद्रा विहार', -480, -700, 330], ['Talwandi', 'तलवंडी', -800, -1330, 360], ['Mahaveer Nagar', 'महावीर नगर', -800, 60, 420], ['Indraprastha Industrial Area', 'इंद्रप्रस्थ इंडस्ट्रियल एरिया', 790, -560, 420], ['Vigyan Nagar', 'विज्ञान नगर', 880, -1470, 330], ['Jawahar Nagar', 'जवाहर नगर', -330, -1470, 230], ['Keshavpura', 'केशवपुरा', -1130, -760, 260], ['City Park', 'सिटी पार्क', 70, -400, 270], ['Gobariya Bawdi', 'गोबरिया बावड़ी', 620, 480, 260], ['Mahaveer Nagar First', 'महावीर नगर प्रथम', -330, 480, 260],
];
export type Pin = [string, number, number, 'coach' | 'spot' | 'food'];
export const PINS: Pin[] = [
  ['AILAAN Sankalp', -433, -134, 'coach'], ['AILAAN Samarth', -432, -285, 'coach'], ['AILAAN Sabal', -385, -318, 'coach'], ['AILAAN Safalya', -375, -28, 'coach'], ['AILAAN Sukalp', -140, -814, 'coach'], ['AILAAN Saavinay', -255, -928, 'coach'], ['AILAAN Samayik', -176, -1308, 'coach'],
  ['City Mall', 570, -109, 'spot'], ['Commerce College', 42, -1215, 'spot'], ['Talwandi Circle', -920, -1125, 'spot'], ['Fountain Circle', -330, 584, 'spot'], ['Global School', -226, -1009, 'spot'], ['Cine Mall', 492, -623, 'spot'], ['Radha Krishna Mandir', -731, -1395, 'spot'],
  ['Swastik Park', -229, 12, 'spot'], ['Wan More Scoop', -95, 10, 'food'],
];
/** Map name to the name on our boards, English and Hindi. */
export const ROADS: Record<string, [string, string]> = {
  'shaheed bhagat singh road': ['Shaheed Bhagat Singh Road', 'शहीद भगत सिंह मार्ग'], 'JK ROAD': ['JK Road', 'जेके रोड'], 'COMMERCE COLLEGE ROAD': ['Commerce College Road', 'कॉमर्स कॉलेज रोड'], 'ORIENTAL BANK ROAD': ['Oriental Bank Road', 'ओरिएंटल बैंक रोड'], 'IL TEMPLE ROAD': ['IL Temple Road', 'आईएल मंदिर रोड'], 'JODHPUR NAMKEEN ROAD': ['Jodhpur Namkeen Road', 'जोधपुर नमकीन रोड'], 'SWAMI DYANAND SARASWATI ROAD': ['Swami Dayanand Road', 'स्वामी दयानंद मार्ग'], 'Allen sankalp road': ['Sankalp Road', 'संकल्प रोड'], 'ROAD NUMBER 2': ['Road No. 2', 'रोड नंबर 2'], 'Road 1': ['Road No. 1', 'रोड नंबर 1'], 'sabji mandi main road': ['Sabji Mandi Road', 'सब्जी मंडी रोड'], 'DAV SCHOOL ROAD': ['DAV School Road', 'डीएवी स्कूल रोड'], 'SWARNIM PATH': ['Swarnim Path', 'स्वर्णिम पथ'], 'JAIN TEMPLE ROAD': ['Jain Temple Road', 'जैन मंदिर रोड'], 'Jhalawar Road': ['Jhalawar Road', 'झालावाड़ रोड'], 'Vigyan Nagar Flyover': ['Vigyan Nagar Flyover', 'विज्ञान नगर फ्लाईओवर'],
};
export const areaAt = (x: number, z: number) => { let b: (typeof AREAS)[number] | null = null, s = 1.15; for (const a of AREAS) { const d = Math.hypot(a[2] - x, a[3] - z) / a[4]; if (d < s) { s = d; b = a; } } return b; };
