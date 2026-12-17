export type SkillCategory = 'Repair' | 'Construction' | 'Cleaning' | 'Household' | 'Technical' | 'Other'

export const skillCatalog = [
  { name: 'Electrician', category: 'Repair' },
  { name: 'Plumber', category: 'Repair' },
  { name: 'AC & Appliance Technician', category: 'Repair' },
  { name: 'Waterproofing Specialist', category: 'Repair' },
  { name: 'RO / Water Purifier Technician', category: 'Repair' },
  { name: 'Painter', category: 'Construction' },
  { name: 'Carpenter', category: 'Construction' },
  { name: 'Mason / Tiles Worker (Mistri)', category: 'Construction' },
  { name: 'Welder / Fabrication', category: 'Construction' },
  { name: 'Deep Cleaning Specialist', category: 'Cleaning' },
  { name: 'Pest Control Technician', category: 'Cleaning' },
  { name: 'Housekeeping / Maid', category: 'Cleaning' },
  { name: 'Packers & Movers / Helper', category: 'Household' },
  { name: 'Cook / Home Chef', category: 'Household' },
  { name: 'Driver', category: 'Household' },
  { name: 'Gardener (Mali)', category: 'Household' },
  { name: 'CCTV & Wi-Fi Installer', category: 'Technical' },
  { name: 'Solar Panel Technician', category: 'Technical' },
] as const satisfies readonly { name: string; category: SkillCategory }[]

export type SkillName = (typeof skillCatalog)[number]['name']

export const skillOptions: SkillName[] = skillCatalog.map(({ name }) => name)

export const skillCategories: SkillCategory[] = [
  'Repair',
  'Construction',
  'Cleaning',
  'Household',
  'Technical',
  'Other',
]

export function getSkillCategory(skill: string): SkillCategory {
  return skillCatalog.find((entry) => entry.name === skill)?.category ?? 'Other'
}
