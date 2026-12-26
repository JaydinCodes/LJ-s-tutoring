import type { CareerFieldId } from './careerFields';
import type { ProviderKey } from './careerProviders';

type RoleOptions = {
  aliases?: readonly string[];
  next?: string;
  subjects?: readonly string[];
  providers?: readonly ProviderKey[];
  artwork?: string;
};

type RoleDefinition = readonly [id: string, title: string, work: string, options?: RoleOptions];

const rolesByField: Record<CareerFieldId, readonly RoleDefinition[]> = {
  software: [
    ['software-developer', 'Software Developer', 'Writes, tests and maintains the applications people use.'],
    ['frontend-developer', 'Frontend Developer', 'Builds the screens and interactions people use in websites and web apps.', { aliases: ['web developer', 'front end'], next: 'Build a small accessible website and compare computing programmes with a practical web-development component.' }],
    ['mobile-app-developer', 'Mobile App Developer', 'Builds and tests phone apps, including how they work on different devices and connections.'],
    ['software-test-analyst', 'Software Test Analyst', 'Plans tests, reproduces product problems and checks fixes before a software release.', { aliases: ['QA', 'tester'] }],
    ['systems-analyst', 'Systems Analyst', 'Maps how a business works and translates its needs into changes to information systems.'],
  ],
  data: [
    ['data-analyst', 'Data Analyst', 'Cleans data and turns it into reports that support decisions.'],
    ['statistician', 'Statistician', 'Designs ways to collect data and estimates what the results say about a population.'],
    ['business-intelligence-developer', 'Business Intelligence Developer', 'Builds data models and dashboards people use to monitor their organisation.', { aliases: ['BI', 'reporting'] }],
    ['actuary', 'Actuary', 'Uses probability and finance to estimate uncertain costs, such as future insurance claims.', { providers: ['actuaries', 'uctStatistics'], next: 'Check actuarial science programmes and the Actuarial Society’s professional route. General statistics study can build useful skills.' }],
  ],
  itServices: [
    ['cybersecurity-analyst', 'Cybersecurity Analyst', 'Monitors security alerts and helps an organisation protect its systems.', { aliases: ['information security', 'security operations'] }],
    ['it-support-technician', 'IT Support Technician', 'Helps people solve device, account, printer and software problems.', { aliases: ['help desk', 'desktop support'], next: 'Look for ICT training with technical support practice and build a supervised troubleshooting portfolio.' }],
    ['network-technician', 'Network Technician', 'Sets up and maintains the connections that let computers communicate.'],
    ['cloud-support-associate', 'Cloud Support Associate', 'Helps users resolve technical issues in hosted services and infrastructure.'],
  ],
  clinical: [
    ['registered-nurse', 'Registered Nurse', 'Provides nursing care, monitors patients and works with other health professionals.', { providers: ['uwcNursing', 'ukznNursing', 'sanc'], next: 'Check approved nursing programmes and the registration category with the South African Nursing Council.', artwork: 'registered-nurse' }],
    ['medical-doctor', 'Medical Doctor', 'Assesses patients, makes diagnoses and coordinates treatment and follow-up.', { aliases: ['GP', 'physician'], next: 'Compare MBChB programmes and check clinical selection and registration with the faculty and HPCSA.' }],
    ['emergency-care-practitioner', 'Emergency Care Practitioner', 'Provides pre-hospital emergency care and coordinates safe patient transport.', { aliases: ['paramedic', 'ambulance'], providers: ['cputEmergency', 'hpcsa'], next: 'Check the emergency care qualification and registration category for the scope you want.' }],
    ['pharmacist', 'Pharmacist', 'Checks prescriptions, supplies medicines and advises on their safe use.', { providers: ['uwcPharmacy'], next: 'Compare BPharm programmes and confirm the Pharmacy Council registration process.' }],
  ],
  rehabilitation: [
    ['physiotherapist', 'Physiotherapist', 'Helps patients recover movement and physical function after injury, illness or surgery.'],
    ['occupational-therapist', 'Occupational Therapist', 'Helps people adapt everyday activities at home, school or work.'],
    ['audiologist', 'Audiologist', 'Assesses hearing and helps people manage hearing-related needs.', { artwork: 'hearing-aid-acoustician' }],
    ['speech-language-therapist', 'Speech-Language Therapist', 'Assesses communication and swallowing difficulties and plans appropriate support.'],
    ['hearing-aid-acoustician', 'Hearing Aid Acoustician', 'Fits and adjusts hearing aids within the appropriate scope of practice.', { artwork: 'hearing-aid-acoustician', providers: ['hpcsa'], next: 'Ask the relevant professional board which qualifications lead to hearing aid acoustics registration for your intake.' }],
  ],
  diagnostics: [
    ['biomedical-technologist', 'Biomedical Technologist', 'Works in laboratory settings handling samples, testing equipment or diagnostic processes.'],
    ['medical-laboratory-scientist', 'Medical Laboratory Scientist', 'Analyses patient samples and checks that laboratory results meet quality standards.', { artwork: 'medical-laboratory-scientist' }],
    ['diagnostic-radiographer', 'Diagnostic Radiographer', 'Produces medical images for diagnosis, with attention to patient positioning and safety.', { providers: ['cputImaging', 'hpcsa'], aliases: ['x ray', 'imaging'] }],
    ['dental-technician', 'Dental Technician', 'Makes or repairs dental appliances such as dentures and crowns to a clinical prescription.', { providers: ['cputDental'], next: 'Check the exact Dental Technology qualification and professional registration requirements.' }],
  ],
  infrastructure: [
    ['civil-engineering-technician', 'Civil Engineering Technician', 'Supports planning and measurement for roads, water systems and construction.', { providers: ['cputCivil', 'ecsa'], artwork: 'civil-engineering-technician' }],
    ['civil-engineer', 'Civil Engineer', 'Designs and assesses infrastructure such as roads, bridges or water systems.', { next: 'Compare Civil Engineering degree routes and ask about the professional engineer registration pathway.' }],
    ['quantity-surveyor', 'Quantity Surveyor', 'Estimates project costs and reviews contracts and changes on building projects.', { providers: ['cputBuilt'], artwork: 'quantity-surveyor' }],
    ['geomatics-surveyor', 'Geomatics Surveyor', 'Measures land and prepares accurate spatial records for planning and construction.', { aliases: ['land surveyor', 'geomatics'] }],
    ['architectural-technologist', 'Architectural Technologist', 'Develops technical drawings and details that help a building design become buildable.', { providers: ['cputBuilt'], next: 'Look for Architectural Technology programmes and check portfolio and registration requirements.' }],
    ['construction-site-supervisor', 'Construction Site Supervisor', 'Coordinates day-to-day teams, deliveries and checks on a building site.', { providers: ['cputBuilt', 'cctTrades'] }],
  ],
  engineeringSystems: [
    ['mechanical-engineer', 'Mechanical Engineer', 'Designs and improves machines, equipment and the systems that power them.'],
    ['electrical-engineer', 'Electrical Engineer', 'Designs and evaluates electrical equipment, power systems or control systems.'],
    ['industrial-engineer', 'Industrial Engineer', 'Improves how people, equipment and materials work together in a process.'],
    ['mechatronics-technician', 'Mechatronics Technician', 'Maintains equipment that combines mechanical parts, electronics and control systems.'],
    ['engineering-draughtsperson', 'Engineering Draughtsperson', 'Creates detailed technical drawings and updates them from engineering instructions.', { aliases: ['draughting', 'CAD'] }],
  ],
  finance: [
    ['accountant', 'Accountant', 'Prepares and reviews financial records and explains what they mean for a business.'],
    ['bookkeeper', 'Bookkeeper', 'Records transactions, reconciles balances and prepares the records an accountant needs.', { providers: ['bostonAccounts', 'cputCommerce'] }],
    ['financial-planner', 'Financial Planner', 'Helps clients understand their financial goals and options.', { providers: ['cputCommerce', 'fsca'], next: 'Check the FSCA’s rules for authorisation and competence for the advice you intend to offer.' }],
    ['tax-practitioner', 'Tax Practitioner', 'Helps prepare tax records and returns and explains the rules relevant to a client.', { providers: ['cputCommerce', 'sarsTax'], next: 'Check SARS registration rules for tax practitioners and compare the accounting or tax qualifications that lead there.' }],
    ['credit-analyst', 'Credit Analyst', 'Uses records and agreed criteria to evaluate the risks of a proposed loan.'],
  ],
  administration: [
    ['human-resources-administrator', 'Human Resources Administrator', 'Supports recruitment, onboarding, employee records and HR processes.'],
    ['payroll-administrator', 'Payroll Administrator', 'Checks timesheets, pay changes and deductions before processing pay.'],
    ['office-administrator', 'Office Administrator', 'Coordinates correspondence, schedules, records and supplies for an office.', { aliases: ['receptionist', 'admin clerk'] }],
    ['procurement-officer', 'Procurement Officer', 'Compares suppliers, records purchasing decisions and monitors orders.', { providers: ['cputCommerce', 'bostonLogistics'] }],
  ],
  media: [
    ['video-editor', 'Video Editor', 'Assembles footage, sound and graphics into a clear story for a chosen audience.', { artwork: 'video-editor' }],
    ['camera-operator', 'Camera Operator', 'Frames and records footage for productions, interviews or events.'],
    ['sound-technician', 'Sound Technician', 'Sets up and monitors audio equipment for recordings or live events.'],
    ['production-assistant', 'Production Assistant', 'Keeps a film or media production organised by supporting schedules, equipment and communication.'],
    ['photographer', 'Photographer', 'Plans and captures images, then selects and edits them for the client or publication.'],
  ],
  design: [
    ['ux-designer', 'UX Designer', 'Researches what people need and tests ways to make a product easier to use.', { aliases: ['user experience', 'UI'], artwork: 'ux-designer' }],
    ['graphic-designer', 'Graphic Designer', 'Uses type, illustration and layout to communicate an idea in print or on screen.'],
    ['illustrator', 'Illustrator', 'Makes images that explain a story, idea or product for a specific audience.'],
    ['motion-designer', 'Motion Designer', 'Animates graphics to explain information or tell a visual story.', { providers: ['afdaFilm', 'cputDesign'] }],
  ],
  schools: [
    ['teacher', 'Teacher', 'Plans lessons, teaches learners and uses assessment to guide learning.'],
    ['foundation-phase-teacher', 'Foundation Phase Teacher', 'Helps young learners build their early reading, writing and numeracy skills.', { next: 'Check Foundation Phase BEd programmes and the professional registration process.' }],
    ['technical-subject-teacher', 'Technical Subject Teacher', 'Teaches technical theory and supervises practical work in a school or training setting.'],
    ['learning-support-assistant', 'Learning Support Assistant', 'Helps learners participate in activities and supports work planned by a teacher.', { providers: ['falseBayEducation'], next: 'Ask schools or training providers about the exact support role. Teacher registration applies to qualified teaching posts.' }],
  ],
  earlyYears: [
    ['early-childhood-educator', 'Early Childhood Educator', 'Plans play and language activities for young children and works with their caregivers.', { aliases: ['ECD practitioner', 'preschool'], artwork: 'early-childhood-educator' }],
    ['after-school-facilitator', 'After-school Facilitator', 'Supervises pupils and organises homework support, play and enrichment activities.'],
    ['childcare-assistant', 'Childcare Assistant', 'Supports daily routines, supervision and play in an early learning or care setting.'],
  ],
  legal: [
    ['attorney', 'Attorney', 'Advises and represents clients and prepares legal documents.', { providers: ['uwcLaw'], next: 'Check LLB admission and the Legal Practice Council’s practical training and admission process.' }],
    ['paralegal', 'Paralegal', 'Helps organise case documents, research and client communication.', { providers: ['uwcLaw'], next: 'Compare specific paralegal training options and ask the employer about its qualification criteria.' }],
    ['public-administration-officer', 'Public Administration Officer', 'Helps administer public records, programmes, applications and service processes.', { providers: ['unisaPublic', 'cityCareers'] }],
    ['legal-secretary', 'Legal Secretary', 'Supports legal offices by maintaining case files, correspondence and court schedules.', { providers: ['unisaPublic', 'uwcLaw'] }],
  ],
  community: [
    ['social-worker', 'Social Worker', 'Works with people and families to improve access to support and services.', { providers: ['uwcSocial', 'sacssp'], next: 'Confirm Bachelor of Social Work entry and registration with the South African Council for Social Service Professions.' }],
    ['community-development-worker', 'Community Development Worker', 'Helps residents and organisations plan locally useful projects and access services.', { providers: ['unisaPublic', 'uwcSocial'] }],
    ['clinical-psychologist', 'Clinical Psychologist', 'Assesses mental health needs and provides psychological treatment in an appropriate practice setting.', { providers: ['uctPsychology', 'hpcsa'], next: 'Compare Psychology degree pathways and the later professional master’s and registration steps. An undergraduate degree alone does not qualify you for this role.' }],
    ['youth-programme-facilitator', 'Youth Programme Facilitator', 'Runs developmental activities and mentors young people in a supervised community programme.', { providers: ['uwcSocial', 'cityCareers'] }],
  ],
  information: [
    ['library-assistant', 'Library Assistant', 'Keeps books and records organised and helps readers find information.', { providers: ['unisaLibrary'], artwork: 'library-assistant' }],
    ['librarian', 'Librarian', 'Develops library collections and helps people access trustworthy information.', { providers: ['unisaLibrary'] }],
    ['records-officer', 'Records Officer', 'Organises official records and tracks how they are stored, retrieved and protected.', { providers: ['unisaLibrary', 'unisaPublic'] }],
    ['sign-language-interpreter', 'South African Sign Language Interpreter', 'Interprets between SASL and spoken language in settings such as education and public services.', { aliases: ['SASL', 'interpreter'], providers: ['ufsSign'], artwork: 'sign-language-interpreter' }],
  ],
  electricalTrades: [
    ['electrician', 'Electrician', 'Installs and maintains electrical equipment in domestic, commercial or industrial settings.', { artwork: 'electrician' }],
    ['solar-pv-installer', 'Solar PV Installer', 'Works with a team to fit and maintain photovoltaic equipment and mounting systems.', { aliases: ['solar panels', 'renewables'], providers: ['cctElectrician', 'saretec'], artwork: 'solar-pv-installer', next: 'Build an electrical training foundation and compare PV-specific training. Check which tasks require an authorised electrical practitioner.' }],
    ['refrigeration-technician', 'Refrigeration and Air Conditioning Technician', 'Maintains cooling equipment and diagnoses faults.', { aliases: ['HVAC'], providers: ['northlinkTrades', 'artisan'], next: 'Check the occupational route for refrigeration and air conditioning and the requirements for handling refrigerants.' }],
    ['electrical-installation-assistant', 'Electrical Installation Assistant', 'Supports a qualified worker by preparing materials and helping with supervised job tasks.'],
  ],
  fabrication: [
    ['welder', 'Welder', 'Joins fabricated parts and checks the quality of completed welds.', { artwork: 'welder' }],
    ['boilermaker', 'Boilermaker', 'Makes and repairs metal structures, vessels and plant components from drawings.'],
    ['fitter-and-turner', 'Fitter and Turner', 'Machines and fits components for equipment and checks their dimensions.'],
    ['millwright', 'Millwright', 'Installs and maintains machines with both mechanical and electrical systems.'],
    ['cnc-machine-operator', 'CNC Machine Operator', 'Runs computer-controlled machinery and checks parts against specifications.'],
  ],
  buildingTrades: [
    ['plumber', 'Plumber', 'Fits and repairs water, drainage and sanitary systems.', { providers: ['cctTrades', 'artisan'] }],
    ['carpenter', 'Carpenter', 'Measures and assembles timber parts for structures, fittings and finishes.'],
    ['cabinet-maker', 'Cabinet Maker', 'Builds cabinets and furniture parts from measured plans.'],
    ['bricklayer', 'Bricklayer', 'Builds brick or block walls to the required lines, levels and dimensions.'],
  ],
  automotive: [
    ['automotive-mechanic', 'Automotive Motor Mechanic', 'Inspects and repairs vehicle systems and records the work completed.', { aliases: ['car mechanic', 'motor technician'] }],
    ['diesel-mechanic', 'Diesel Mechanic', 'Diagnoses and maintains diesel equipment used in transport, industry and agriculture.', { providers: ['northlinkTrades', 'artisan'] }],
    ['automotive-electrician', 'Automotive Electrician', 'Diagnoses and repairs electrical and electronic faults on vehicles.'],
  ],
  nailsAndBeauty: [
    ['nail-technician', 'Nail Technician', 'Provides nail care, manicures and nail enhancements, and consults with clients about suitable services.', { aliases: ['nail therapist', 'nail artist', 'manicurist'], providers: ['shilohNails', 'smtNails', 'saqaNails', 'cctBeauty'], artwork: 'nail-technician', next: 'Compare the Nail Therapist qualification record and a provider’s practical training. The TVET Beauty Practitioner programme is a related option with a different title and scope.' }],
    ['beauty-therapist', 'Beauty Therapist', 'Provides beauty treatments and checks whether a service is appropriate for the client.', { aliases: ['beauty practitioner', 'somatology'] }],
    ['make-up-artist', 'Make-up Artist', 'Applies make-up for clients, photoshoots or performances and manages clean equipment.', { next: 'Build a portfolio and check which make-up or beauty skills a course actually includes.' }],
    ['spa-therapist', 'Spa Therapist', 'Provides spa services within training scope and maintains client care and hygiene.'],
  ],
  grooming: [
    ['hairdresser', 'Hairdresser', 'Cuts, styles and cares for hair and advises clients on maintaining a style.'],
    ['barber', 'Barber', 'Provides haircuts, beard grooming and care advice in a barber shop.', { artwork: 'barber', next: 'Ask which services are covered by the hairdressing or barbering training and how much supervised practice is included.' }],
    ['salon-assistant', 'Salon Assistant', 'Prepares clean stations, welcomes clients and supports supervised services.'],
  ],
  contact: [
    ['contact-centre-agent', 'Contact Centre Agent', 'Answers customer calls and messages, records outcomes and helps resolve service requests.', { aliases: ['call centre', 'call center', 'BPO', 'customer care'], artwork: 'contact-centre-agent' }],
    ['technical-support-agent', 'Technical Support Agent', 'Talks customers through routine product or connection issues and escalates cases that need specialist help.', { providers: ['edgeContact', 'falseBayIct'] }],
    ['contact-centre-team-leader', 'Contact Centre Team Leader', 'Coaches agents and monitors service quality and team performance.', { aliases: ['call centre supervisor'], next: 'Build contact-centre experience first and ask employers about their internal team-leader development routes.' }],
    ['contact-centre-quality-analyst', 'Contact Centre Quality Analyst', 'Reviews sample interactions and uses a scoring guide to coach service improvements.', { aliases: ['call centre QA', 'quality assurance'] }],
  ],
  sales: [
    ['digital-marketer', 'Digital Marketer', 'Plans campaigns and measures how people respond across digital channels.', { artwork: 'digital-marketer' }],
    ['retail-sales-assistant', 'Retail Sales Assistant', 'Helps shoppers, explains products and processes transactions.', { aliases: ['shop assistant', 'cashier'] }],
    ['visual-merchandiser', 'Visual Merchandiser', 'Organises displays so shoppers can understand and find products.', { providers: ['cputRetail', 'cputDesign'] }],
    ['retail-store-supervisor', 'Retail Store Supervisor', 'Coordinates the shop floor, staffing, stock and customer issues during a shift.'],
  ],
  foodService: [
    ['chef', 'Chef', 'Plans or prepares meals and maintains food quality in a professional kitchen.', { artwork: 'chef' }],
    ['baker', 'Baker', 'Produces bread and baked goods consistently using recipes and production schedules.'],
    ['pastry-chef', 'Pastry Chef', 'Makes desserts and pastries and adjusts techniques for texture and presentation.'],
    ['food-service-supervisor', 'Food Service Supervisor', 'Coordinates service staff and checks that orders, stock and hygiene are managed.'],
  ],
  tourism: [
    ['travel-consultant', 'Travel Consultant', 'Helps clients compare, plan and book travel arrangements.'],
    ['tour-guide', 'Tourist Guide', 'Leads visitors and interprets local places, history or nature.', { providers: ['cctTravel', 'tourismRegistration'], next: 'Check guide registration in your province and find accredited training for the type of guiding you want to do.' }],
    ['hotel-front-desk-agent', 'Hotel Front Desk Agent', 'Welcomes guests and manages check-ins, room information and booking queries.', { providers: ['cctHospitality', 'cctTravel'] }],
    ['events-coordinator', 'Events Coordinator', 'Organises schedules, venues and suppliers for events and coordinates changes.'],
  ],
  supplyChain: [
    ['warehouse-coordinator', 'Warehouse Coordinator', 'Plans receiving, storage and dispatch so orders leave accurately and on time.', { artwork: 'warehouse-coordinator' }],
    ['inventory-controller', 'Inventory Controller', 'Checks stock records against actual stock and investigates discrepancies.'],
    ['transport-dispatcher', 'Transport Dispatcher', 'Assigns vehicles, tracks deliveries and communicates changes to drivers and customers.'],
    ['supply-chain-planner', 'Supply Chain Planner', 'Forecasts demand and coordinates how stock moves between suppliers and customers.'],
  ],
  maritime: [
    ['freight-forwarding-agent', 'Freight Forwarding Agent', 'Organises the collection and movement of shipments and checks transport documents.'],
    ['shipping-clerk', 'Shipping Clerk', 'Prepares and tracks shipment records and communicates with carriers or clients.'],
    ['port-operations-coordinator', 'Port Operations Coordinator', 'Helps coordinate vessel schedules, cargo handling and records at a port.'],
  ],
  farming: [
    ['crop-farmer', 'Crop Farmer', 'Plans planting, crop care, harvests and sales for a growing operation.', { artwork: 'farmer' }],
    ['livestock-farmer', 'Livestock Farmer', 'Manages animal care, feeding, breeding records and production.'],
    ['horticulture-technician', 'Horticulture Technician', 'Supports plant production and checks growing conditions in nurseries or gardens.'],
    ['irrigation-technician', 'Irrigation Technician', 'Installs and maintains systems that deliver water to crops and landscapes.'],
  ],
  agrifood: [
    ['agricultural-extension-officer', 'Agricultural Extension Officer', 'Helps farmers compare practices and apply relevant technical information.', { artwork: 'farmer' }],
    ['food-technologist', 'Food Technologist', 'Helps develop food products and improve manufacturing or quality procedures.'],
    ['food-quality-controller', 'Food Quality Controller', 'Checks ingredients, records and finished products against quality procedures.'],
    ['soil-scientist', 'Soil Scientist', 'Studies soils to understand how they affect crops, land use and resource management.'],
  ],
  conservation: [
    ['conservation-field-ranger', 'Conservation Field Ranger', 'Patrols and monitors a conservation area and records observations for site managers.', { aliases: ['park ranger', 'field ranger'], providers: ['cityCareers', 'suScience'], artwork: 'conservation-ranger' }],
    ['environmental-health-practitioner', 'Environmental Health Practitioner', 'Assesses environmental conditions that affect people’s health.', { providers: ['cputEnvironment', 'hpcsa'] }],
    ['water-process-controller', 'Water Process Controller', 'Monitors treatment operations, records test results and responds to process changes.', { providers: ['cityCareers'], next: 'Ask a water-services employer about the current recognised training and operator requirements for the plant.' }],
    ['environmental-consultant', 'Environmental Consultant', 'Investigates environmental impacts and helps project teams prepare reports and mitigation plans.'],
  ],
  earthScience: [
    ['gis-technician', 'GIS Technician', 'Maintains digital maps and prepares spatial data to answer practical questions.', { aliases: ['geographic information systems', 'mapping'] }],
    ['geologist', 'Geologist', 'Collects evidence about rocks and landscapes and uses it to interpret geological processes.', { providers: ['suEarth'] }],
    ['climate-data-analyst', 'Climate Data Analyst', 'Uses observations and models to explain patterns and changes in climate data.', { providers: ['suScience', 'uctStatistics'] }],
    ['marine-science-technician', 'Marine Science Technician', 'Supports monitoring and records field or laboratory observations for marine research.', { providers: ['uctScience', 'suScience'] }],
  ],
  publicSafety: [
    ['firefighter', 'Firefighter', 'Works in a trained crew to respond to fires, rescues and other emergencies.'],
    ['traffic-officer', 'Traffic Officer', 'Supports road safety, directs traffic and enforces relevant traffic requirements.', { providers: ['rtmc'] }],
    ['police-officer', 'Police Officer', 'Supports public safety, responds to incidents and works within established policing procedures.', { providers: ['saps'] }],
    ['emergency-dispatcher', 'Emergency Dispatcher', 'Takes emergency calls, records essential information and coordinates the dispatch of responders.', { aliases: ['emergency call centre', 'dispatcher'], providers: ['cityCareers', 'edgeContact'] }],
  ],
};

export const careerRoles = Object.entries(rolesByField).flatMap(([field, roles]) =>
  roles.map(([id, title, work, options]) => ({ id, field: field as CareerFieldId, title, work, ...options })),
);

export const careerRoleById = new Map(careerRoles.map(role => [role.id, role]));
