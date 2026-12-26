import type { ProviderKey } from './careerProviders';

export type CareerField = {
  sector: string;
  title: string;
  subjects: readonly string[];
  why: string;
  next: string;
  providers: readonly ProviderKey[];
  artwork: string;
};

export const careerFields = {
  software: {
    sector: 'technology', title: 'Software and digital products',
    subjects: ['Mathematics', 'Information Technology', 'English'],
    why: 'Logic helps you build and debug systems. English helps you explain an idea and document a solution.',
    next: 'Compare a computing degree, an ICT diploma and a Higher Certificate. Build a small project to learn what kind of development you like.',
    providers: ['uctScience', 'cputIct', 'tutIt', 'eduvosComputing'], artwork: 'software-developer',
  },
  data: {
    sector: 'technology', title: 'Data, statistics and research',
    subjects: ['Mathematics', 'Information Technology', 'Economics'],
    why: 'Mathematics supports statistics. Coding helps you analyse data and Economics gives examples of real decisions supported by evidence.',
    next: 'Compare statistics, computing and commerce programmes. Practise turning a public data set into a short explanation.',
    providers: ['uctStatistics', 'uctScience'], artwork: 'data-analyst',
  },
  itServices: {
    sector: 'technology', title: 'IT support, networks and security',
    subjects: ['Mathematics', 'Information Technology', 'Computer Applications Technology'],
    why: 'These subjects develop logic, file handling and familiarity with the systems you will support.',
    next: 'Start by comparing ICT diplomas and NC(V) Information Technology routes. Build fundamentals in systems, networking and safe troubleshooting.',
    providers: ['falseBayIct', 'cputIct', 'tutIt', 'eduvosComputing'], artwork: 'cybersecurity-analyst',
  },
  clinical: {
    sector: 'health-science', title: 'Clinical care and emergency services',
    subjects: ['Life Sciences', 'Physical Sciences', 'Mathematics', 'English'],
    why: 'Science supports the study of the body and health. Clear reading and communication matter for both training and patient care.',
    next: 'Find the qualification for your exact clinical role and check the professional body and approved training site before applying.',
    providers: ['uctHealth', 'hpcsa'], artwork: 'registered-nurse',
  },
  rehabilitation: {
    sector: 'health-science', title: 'Rehabilitation, hearing and communication',
    subjects: ['Life Sciences', 'Physical Sciences', 'Mathematics', 'English'],
    why: 'Science helps you understand movement, hearing and communication. Language subjects build listening and explanation skills.',
    next: 'Compare the exact professional programme for the role. Similar degrees can lead to different registration categories.',
    providers: ['uctHealth', 'hpcsa'], artwork: 'hearing-aid-acoustician',
  },
  diagnostics: {
    sector: 'health-science', title: 'Diagnostics, laboratory and dental technology',
    subjects: ['Physical Sciences', 'Life Sciences', 'Mathematics'],
    why: 'Chemistry, biology and precise calculations support lab work, imaging and quality control.',
    next: 'Choose the career-specific programme and check its professional registration category.',
    providers: ['cputBiomedical', 'hpcsa'], artwork: 'medical-laboratory-scientist',
  },
  infrastructure: {
    sector: 'engineering', title: 'Infrastructure and the built environment',
    subjects: ['Mathematics', 'Physical Sciences', 'Engineering Graphics and Design', 'Geography'],
    why: 'Mathematics supports measurement and design. Drawing and Geography help you interpret sites and technical plans.',
    next: 'Compare civil engineering, construction, surveying and architecture qualifications by role. Check professional registration or portfolio requirements where relevant.',
    providers: ['cputCivil', 'cputBuilt'], artwork: 'civil-engineering-technician',
  },
  engineeringSystems: {
    sector: 'engineering', title: 'Mechanical, electrical and industrial design',
    subjects: ['Mathematics', 'Physical Sciences', 'Engineering Graphics and Design'],
    why: 'These subjects help you model forces, understand systems and communicate designs.',
    next: 'Compare technician, technologist and engineering degree routes. Use the faculty prospectus to check programme-specific eligibility.',
    providers: ['cputBuilt'], artwork: 'quantity-surveyor',
  },
  finance: {
    sector: 'business', title: 'Accounting, banking and financial services',
    subjects: ['Accounting', 'Mathematics', 'Business Studies', 'Economics'],
    why: 'Accounting teaches how money moves through a business. Mathematics and Economics help you interpret decisions and risk.',
    next: 'Compare accounting and commerce programmes and check the additional professional route if you want a protected designation or regulated work.',
    providers: ['cputCommerce', 'bostonAccounts'], artwork: 'accountant',
  },
  administration: {
    sector: 'business', title: 'People, offices and business operations',
    subjects: ['English', 'Business Studies', 'Computer Applications Technology', 'Mathematical Literacy'],
    why: 'Communication, documents, spreadsheets and practical numerical work are everyday office skills.',
    next: 'Compare business administration, human resources and office administration routes. Check which credential an employer asks for.',
    providers: ['cputCommerce', 'falseBayOffice'], artwork: 'human-resources-administrator',
  },
  media: {
    sector: 'creative-arts', title: 'Film, sound, photography and storytelling',
    subjects: ['English', 'Visual Arts', 'Dramatic Arts', 'Computer Applications Technology'],
    why: 'Language and the arts build storytelling and visual judgement. Digital tools help you turn an idea into a completed production.',
    next: 'Start a small portfolio. Compare creative production programmes, equipment access and practical work opportunities.',
    providers: ['afdaFilm'], artwork: 'video-editor',
  },
  design: {
    sector: 'creative-arts', title: 'Visual, interactive and communication design',
    subjects: ['Design', 'Visual Arts', 'English', 'Computer Applications Technology'],
    why: 'You will use visual composition, research and communication to explain and test ideas.',
    next: 'Build a portfolio that shows your process alongside finished work. Check each provider’s selection or portfolio requirements.',
    providers: ['cputDesign'], artwork: 'ux-designer',
  },
  schools: {
    sector: 'education', title: 'School teaching and learning support',
    subjects: ['English', 'Mathematics', 'Life Sciences', 'History'],
    why: 'Strong language skills support teaching. Subjects you enjoy may help you choose a future teaching specialisation.',
    next: 'Check the teaching phase and subjects covered by a BEd or an appropriate degree followed by a PGCE. Confirm professional registration for teaching posts.',
    providers: ['uwcEducation', 'sace'], artwork: 'teacher',
  },
  earlyYears: {
    sector: 'education', title: 'Early childhood and after-school care',
    subjects: ['English', 'Life Sciences', 'Mathematical Literacy'],
    why: 'You will use language for stories and conversations, practical numeracy for activities and an understanding of development and wellbeing.',
    next: 'Compare Early Childhood Development programmes and supervised practice. A school-teaching role has a separate qualification route.',
    providers: ['falseBayEducation'], artwork: 'early-childhood-educator',
  },
  legal: {
    sector: 'public-service', title: 'Law, governance and administration',
    subjects: ['English', 'History', 'Business Studies', 'Computer Applications Technology'],
    why: 'These subjects help you read evidence, write clearly and understand how organisations operate.',
    next: 'Compare a professional law qualification with public administration or office routes. Check the exact qualification attached to the role.',
    providers: ['uwcLaw', 'unisaPublic'], artwork: 'library-assistant',
  },
  community: {
    sector: 'public-service', title: 'Community work and wellbeing',
    subjects: ['English', 'Life Sciences', 'History', 'Geography'],
    why: 'Communication and social context matter when you work alongside people, families and communities.',
    next: 'Compare social work, psychology and community development study. The protected professions have their own training and registration steps.',
    providers: ['uwcSocial', 'uctPsychology'], artwork: 'social-worker',
  },
  information: {
    sector: 'public-service', title: 'Libraries, information and language access',
    subjects: ['English', 'Computer Applications Technology', 'History'],
    why: 'You need to organise information, use digital systems and communicate accurately with different audiences.',
    next: 'Find training that matches the exact role. Compare information science with specialist language or interpreting routes.',
    providers: ['unisaLibrary', 'ufsSign'], artwork: 'library-assistant',
  },
  electricalTrades: {
    sector: 'trades', title: 'Electrical work, cooling and solar',
    subjects: ['Mathematics', 'Physical Sciences', 'Electrical Technology', 'Engineering Graphics and Design'],
    why: 'Measurement, electrical theory and reading drawings support training and fault-finding.',
    next: 'Compare vocational study with an occupational programme or apprenticeship. Ask about workplace training, assessment and sign-off responsibilities.',
    providers: ['cctElectrician', 'artisan'], artwork: 'electrician',
  },
  fabrication: {
    sector: 'trades', title: 'Fabrication, fitting and workshop trades',
    subjects: ['Mathematics', 'Mechanical Technology', 'Physical Sciences', 'Engineering Graphics and Design'],
    why: 'Workshop work depends on accurate measurements, materials knowledge and interpreting drawings.',
    next: 'Check that the provider offers your exact trade, and ask about work placement and the trade-test route.',
    providers: ['northlinkTrades', 'artisan'], artwork: 'welder',
  },
  buildingTrades: {
    sector: 'trades', title: 'Building, plumbing and woodwork',
    subjects: ['Mathematics', 'Mathematical Literacy', 'Civil Technology', 'Engineering Graphics and Design'],
    why: 'Plans, measurements, materials and estimating help throughout a building project. Check which school maths subject the training provider accepts.',
    next: 'Match the occupational programme or apprenticeship to the trade. Confirm workplace and assessment arrangements with the college.',
    providers: ['cctTrades', 'artisan'], artwork: 'welder',
  },
  automotive: {
    sector: 'trades', title: 'Vehicle repair and maintenance',
    subjects: ['Mathematics', 'Mechanical Technology', 'Physical Sciences'],
    why: 'Understanding motion, components and measured evidence helps you identify and explain faults.',
    next: 'Compare motor mechanics or diesel-specific training and ask where the supervised workshop experience happens.',
    providers: ['northlinkMotor', 'northlinkTrades', 'artisan'], artwork: 'welder',
  },
  nailsAndBeauty: {
    sector: 'beauty', title: 'Nails, beauty and skincare',
    subjects: ['Life Sciences', 'Business Studies', 'English', 'Mathematical Literacy'],
    why: 'These subjects help with hygiene concepts, client communication, stock and pricing.',
    next: 'Check whether you will earn an occupational qualification, part-qualification or a short-course award. Ask about supervised practical work and provider approval.',
    providers: ['cctBeauty'], artwork: 'nail-technician',
  },
  grooming: {
    sector: 'beauty', title: 'Hairdressing, barbering and salon work',
    subjects: ['Business Studies', 'English', 'Life Sciences'],
    why: 'Client consultation, hygiene and service management are as important as technique.',
    next: 'Compare approved occupational training and supervised salon practice. Ask which services the course prepares you to perform.',
    providers: ['cctHair', 'cjcHair'], artwork: 'barber',
  },
  contact: {
    sector: 'customer-service', title: 'Call centres and customer support',
    subjects: ['English', 'Computer Applications Technology', 'Business Studies', 'Mathematical Literacy'],
    why: 'You will write notes, listen carefully, use computer systems and accurately explain information to customers.',
    next: 'Compare direct employer recruitment with a work-based contact-centre learnership. Check who can apply and whether an employer placement is part of the offer.',
    providers: ['edgeContact', 'servicesSeta', 'falseBayOffice'], artwork: 'contact-centre-agent',
  },
  sales: {
    sector: 'customer-service', title: 'Retail, sales and marketing',
    subjects: ['Business Studies', 'English', 'Mathematical Literacy', 'Design'],
    why: 'Spoken communication and practical numeracy help with service and sales. Design helps with merchandising and campaign materials.',
    next: 'Explore practical retail work and compare retail or marketing programmes. For digital marketing, build a small portfolio that explains the results of your work.',
    providers: ['cputRetail', 'cputCommerce'], artwork: 'digital-marketer',
  },
  foodService: {
    sector: 'hospitality', title: 'Food, baking and hospitality service',
    subjects: ['Hospitality Studies', 'Consumer Studies', 'English', 'Mathematical Literacy'],
    why: 'Practical food skills, hygiene, measuring and customer communication all matter in a professional kitchen.',
    next: 'Check practical training, the qualification awarded and whether workplace experience is included.',
    providers: ['cctHospitality'], artwork: 'chef',
  },
  tourism: {
    sector: 'hospitality', title: 'Travel, tourism and guest services',
    subjects: ['Tourism', 'Geography', 'English', 'Business Studies'],
    why: 'You will explain places, solve travel problems and communicate with customers from different backgrounds.',
    next: 'Compare tourism and hospitality qualifications. Check any separate registration or employer selection needed for the role.',
    providers: ['cctTravel', 'cctHospitality', 'dutTourism'], artwork: 'chef',
  },
  supplyChain: {
    sector: 'logistics', title: 'Warehousing, dispatch and supply chains',
    subjects: ['Mathematical Literacy', 'Mathematics', 'Business Studies', 'Computer Applications Technology'],
    why: 'Stock, scheduling and transport decisions depend on accurate numbers and reliable records.',
    next: 'Compare work-based warehouse roles with logistics or supply chain qualifications. Ask about the maths subject accepted at entry.',
    providers: ['bostonLogistics', 'cputCommerce'], artwork: 'warehouse-coordinator',
  },
  maritime: {
    sector: 'logistics', title: 'Shipping, ports and freight',
    subjects: ['Geography', 'Mathematics', 'English', 'Business Studies'],
    why: 'You will work with routes, schedules, cargo records and coordination between people in different places.',
    next: 'Compare shipping and logistics programmes. If you want to work at sea, check the separate maritime training and certification route.',
    providers: ['dutShipping'], artwork: 'warehouse-coordinator',
  },
  farming: {
    sector: 'agriculture', title: 'Crop, livestock and farm operations',
    subjects: ['Agricultural Sciences', 'Life Sciences', 'Mathematics', 'Business Studies'],
    why: 'Science helps you understand plants and animals. Practical business skills help you plan a growing season and track costs.',
    next: 'Compare agricultural college and university routes by production area. Ask where you will get practical experience.',
    providers: ['elsenburg', 'suAgri', 'vhembeCourses'], artwork: 'farmer',
  },
  agrifood: {
    sector: 'agriculture', title: 'Food production, quality and agricultural advisory',
    subjects: ['Agricultural Sciences', 'Physical Sciences', 'Life Sciences', 'Mathematics'],
    why: 'You will use science to understand production, product quality and the conditions that affect growers.',
    next: 'Compare food science, agricultural science and vocational routes that fit the work you want to do.',
    providers: ['suAgri', 'elsenburg'], artwork: 'farmer',
  },
  conservation: {
    sector: 'environment', title: 'Conservation, rivers and environmental health',
    subjects: ['Life Sciences', 'Geography', 'Physical Sciences', 'Mathematics'],
    why: 'Science explains ecosystems and health risks. Geography helps you understand where pressures come from.',
    next: 'Compare environmental science with practical field and municipal routes. Environmental Health is a separate professional training path.',
    providers: ['suScience', 'cityCareers'], artwork: 'conservation-ranger',
  },
  earthScience: {
    sector: 'environment', title: 'Earth science, maps and climate',
    subjects: ['Geography', 'Mathematics', 'Physical Sciences', 'Information Technology'],
    why: 'Maps, measurements and data analysis help you understand landscapes, resources and environmental changes.',
    next: 'Compare geography, earth science, geomatics and other programmes for the exact work. Look for practical mapping or field work in the curriculum.',
    providers: ['suEarth', 'suScience', 'cputCivil'], artwork: 'conservation-ranger',
  },
  publicSafety: {
    sector: 'public-service', title: 'Emergency response and public safety',
    subjects: ['English', 'Life Sciences', 'Geography', 'Mathematical Literacy'],
    why: 'Communication and applying information under pressure are useful. Health and location knowledge help you understand incidents.',
    next: 'Look for official recruitment notices from the municipality or service. Check current selection, fitness, medical and training criteria.',
    providers: ['cityCareers'], artwork: 'registered-nurse',
  },
} as const satisfies Record<string, CareerField>;

export type CareerFieldId = keyof typeof careerFields;
