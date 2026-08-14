"""Static Chennai geography for the GRSIP demonstration dataset.

Real Chennai zones, arterial roads (approximate polylines around 13.08N 80.27E),
hospitals and police/fire stations. Coordinates are approximate but geographically
sensible so the map view reads correctly to anyone who knows the city.
"""

from __future__ import annotations

# (name, code, population, area_sq_km, lat, lng)
DISTRICTS: list[tuple[str, str, int, float, float, float]] = [
    ("Teynampet", "TEY", 340_000, 11.2, 13.0418, 80.2341),
    ("Adyar", "ADY", 420_000, 17.8, 13.0012, 80.2565),
    ("Anna Nagar", "ANN", 380_000, 14.2, 13.0850, 80.2101),
    ("T. Nagar", "TNG", 310_000, 9.4, 13.0418, 80.2337),
    ("Mylapore", "MYL", 290_000, 8.6, 13.0339, 80.2699),
    ("Velachery", "VEL", 360_000, 20.1, 12.9756, 80.2207),
    ("Tambaram", "TAM", 440_000, 24.6, 12.9249, 80.1000),
    ("Ambattur", "AMB", 470_000, 22.4, 13.1143, 80.1548),
    ("Perambur", "PER", 330_000, 12.8, 13.1073, 80.2332),
    ("Royapuram", "ROY", 280_000, 10.2, 13.1113, 80.2946),
    ("Egmore", "EGM", 260_000, 7.9, 13.0732, 80.2609),
    ("Guindy", "GUI", 300_000, 13.5, 13.0067, 80.2206),
    ("Sholinganallur", "SHO", 390_000, 28.3, 12.9010, 80.2279),
    ("Madhavaram", "MAD", 310_000, 19.7, 13.1487, 80.2311),
    ("Kodambakkam", "KOD", 320_000, 10.8, 13.0521, 80.2255),
]

# (name, code, district_code, road_type, length_km, lanes, polyline[[lat,lng],...], avg_daily_traffic)
ROADS: list[tuple[str, str, str, str, float, int, list[list[float]], int]] = [
    ("Anna Salai (Mount Road)", "RD-001", "TEY", "arterial", 15.0, 6,
     [[13.0850, 80.2750], [13.0700, 80.2620], [13.0580, 80.2500], [13.0418, 80.2341], [13.0250, 80.2200], [13.0100, 80.2100]], 142_000),
    ("Rajiv Gandhi Salai (OMR)", "RD-002", "SHO", "highway", 45.0, 6,
     [[12.9900, 80.2450], [12.9600, 80.2430], [12.9300, 80.2320], [12.9010, 80.2279], [12.8700, 80.2260]], 118_000),
    ("East Coast Road (ECR)", "RD-003", "SHO", "highway", 40.0, 4,
     [[13.0050, 80.2660], [12.9700, 80.2600], [12.9350, 80.2560], [12.9000, 80.2520], [12.8600, 80.2480]], 86_000),
    ("GST Road (NH-45)", "RD-004", "TAM", "highway", 38.0, 6,
     [[13.0067, 80.2100], [12.9800, 80.1800], [12.9550, 80.1450], [12.9249, 80.1000], [12.9000, 80.0700]], 128_000),
    ("Poonamallee High Road (NH-4)", "RD-005", "EGM", "highway", 20.0, 6,
     [[13.0790, 80.2740], [13.0760, 80.2560], [13.0732, 80.2400], [13.0710, 80.2200], [13.0680, 80.1950]], 110_000),
    ("EVR Periyar Salai", "RD-006", "EGM", "arterial", 12.0, 6,
     [[13.0820, 80.2760], [13.0790, 80.2620], [13.0745, 80.2480], [13.0700, 80.2320]], 96_000),
    ("Kamarajar Salai (Beach Road)", "RD-007", "MYL", "arterial", 6.5, 4,
     [[13.0620, 80.2830], [13.0480, 80.2800], [13.0339, 80.2770], [13.0200, 80.2740]], 62_000),
    ("Inner Ring Road", "RD-008", "GUI", "arterial", 18.0, 6,
     [[13.1100, 80.2050], [13.0800, 80.2080], [13.0500, 80.2120], [13.0200, 80.2180], [13.0067, 80.2206]], 104_000),
    ("Outer Ring Road (Chennai ORR)", "RD-009", "AMB", "highway", 62.0, 6,
     [[13.1600, 80.1500], [13.1143, 80.1548], [13.0600, 80.1400], [13.0000, 80.1300], [12.9500, 80.1250]], 74_000),
    ("Arcot Road", "RD-010", "KOD", "arterial", 9.5, 4,
     [[13.0521, 80.2255], [13.0500, 80.2100], [13.0480, 80.1950], [13.0460, 80.1800]], 78_000),
    ("Velachery Main Road", "RD-011", "VEL", "arterial", 8.0, 4,
     [[13.0067, 80.2206], [12.9950, 80.2210], [12.9850, 80.2208], [12.9756, 80.2207]], 71_000),
    ("100 Feet Road (Vadapalani)", "RD-012", "KOD", "arterial", 7.0, 4,
     [[13.0620, 80.2120], [13.0521, 80.2150], [13.0400, 80.2170], [13.0300, 80.2190]], 66_000),
    ("Nelson Manickam Road", "RD-013", "ANN", "sub_arterial", 4.5, 4,
     [[13.0740, 80.2260], [13.0700, 80.2200], [13.0660, 80.2140]], 48_000),
    ("Sardar Patel Road", "RD-014", "GUI", "arterial", 6.0, 6,
     [[13.0100, 80.2350], [13.0067, 80.2280], [13.0050, 80.2206], [13.0030, 80.2120]], 88_000),
    ("Lattice Bridge Road (LB Road)", "RD-015", "ADY", "sub_arterial", 5.5, 4,
     [[13.0080, 80.2570], [13.0012, 80.2565], [12.9930, 80.2560], [12.9850, 80.2555]], 52_000),
    ("Greams Road", "RD-016", "TEY", "local", 2.4, 2,
     [[13.0630, 80.2560], [13.0600, 80.2500], [13.0570, 80.2440]], 31_000),
    ("Cathedral Road", "RD-017", "TEY", "sub_arterial", 3.2, 4,
     [[13.0500, 80.2500], [13.0470, 80.2440], [13.0440, 80.2380]], 44_000),
    ("Dr. Radhakrishnan Salai", "RD-018", "MYL", "sub_arterial", 3.8, 4,
     [[13.0450, 80.2700], [13.0420, 80.2620], [13.0390, 80.2540]], 46_000),
    ("Santhome High Road", "RD-019", "MYL", "sub_arterial", 4.6, 4,
     [[13.0339, 80.2780], [13.0280, 80.2760], [13.0220, 80.2740], [13.0150, 80.2720]], 39_000),
    ("Anna Nagar 2nd Avenue", "RD-020", "ANN", "sub_arterial", 3.6, 4,
     [[13.0900, 80.2150], [13.0850, 80.2101], [13.0800, 80.2050]], 42_000),
    ("Jawaharlal Nehru Salai (100ft Rd)", "RD-021", "AMB", "arterial", 11.0, 6,
     [[13.1200, 80.1650], [13.1143, 80.1548], [13.1050, 80.1450], [13.0950, 80.1350]], 69_000),
    ("Medavakkam Main Road", "RD-022", "VEL", "sub_arterial", 7.5, 4,
     [[12.9756, 80.2207], [12.9650, 80.2100], [12.9550, 80.1980], [12.9450, 80.1870]], 47_000),
    ("Old Mahabalipuram Road (Perungudi)", "RD-023", "SHO", "arterial", 9.0, 6,
     [[12.9700, 80.2440], [12.9600, 80.2420], [12.9500, 80.2400], [12.9400, 80.2380]], 92_000),
    ("Mount Poonamallee Road", "RD-024", "GUI", "arterial", 10.0, 4,
     [[13.0100, 80.2100], [13.0130, 80.1950], [13.0160, 80.1800], [13.0200, 80.1650]], 58_000),
    ("Grand Northern Trunk Road (NH-16)", "RD-025", "MAD", "highway", 24.0, 6,
     [[13.1300, 80.2650], [13.1487, 80.2311], [13.1600, 80.2100], [13.1750, 80.1900]], 82_000),
    ("Perambur High Road", "RD-026", "PER", "sub_arterial", 5.2, 4,
     [[13.1150, 80.2450], [13.1073, 80.2332], [13.1000, 80.2250]], 43_000),
    ("Ennore Express Road", "RD-027", "ROY", "highway", 14.0, 4,
     [[13.1113, 80.2946], [13.1300, 80.2980], [13.1500, 80.3010], [13.1700, 80.3040]], 54_000),
    ("Kathipara Junction Loop", "RD-028", "GUI", "arterial", 3.0, 6,
     [[13.0090, 80.2010], [13.0067, 80.1980], [13.0040, 80.2010], [13.0067, 80.2040], [13.0090, 80.2010]], 135_000),
    ("Vandalur-Kelambakkam Road", "RD-029", "TAM", "sub_arterial", 17.0, 4,
     [[12.8920, 80.0810], [12.8950, 80.1200], [12.8980, 80.1600], [12.9010, 80.2000]], 38_000),
    ("Thiruvanmiyur Beach Road", "RD-030", "ADY", "local", 2.8, 2,
     [[12.9850, 80.2650], [12.9820, 80.2600], [12.9790, 80.2550]], 21_000),
    ("Pallavaram-Thoraipakkam Radial Rd", "RD-031", "VEL", "arterial", 12.0, 4,
     [[12.9670, 80.1500], [12.9620, 80.1800], [12.9580, 80.2100], [12.9550, 80.2350]], 61_000),
    ("College Road", "RD-032", "EGM", "sub_arterial", 2.6, 4,
     [[13.0680, 80.2540], [13.0650, 80.2480], [13.0620, 80.2420]], 36_000),
    ("Sterling Road", "RD-033", "EGM", "local", 2.2, 2,
     [[13.0660, 80.2400], [13.0630, 80.2350], [13.0600, 80.2300]], 24_000),
    ("Usman Road", "RD-034", "TNG", "sub_arterial", 2.9, 4,
     [[13.0480, 80.2340], [13.0440, 80.2337], [13.0390, 80.2330]], 57_000),
    ("North Usman Road", "RD-035", "TNG", "sub_arterial", 2.1, 4,
     [[13.0520, 80.2345], [13.0480, 80.2340]], 49_000),
    ("Ambattur Estate Road", "RD-036", "AMB", "sub_arterial", 4.8, 4,
     [[13.0980, 80.1620], [13.1050, 80.1580], [13.1143, 80.1548]], 41_000),
    ("Madhavaram High Road", "RD-037", "MAD", "sub_arterial", 6.4, 4,
     [[13.1300, 80.2400], [13.1400, 80.2350], [13.1487, 80.2311]], 33_000),
    ("Tambaram Sanatorium Road", "RD-038", "TAM", "local", 3.4, 2,
     [[12.9350, 80.1150], [12.9300, 80.1080], [12.9249, 80.1000]], 27_000),
    ("Besant Nagar 2nd Main Road", "RD-039", "ADY", "local", 2.0, 2,
     [[13.0000, 80.2680], [12.9970, 80.2660], [12.9940, 80.2640]], 18_000),
    ("Koyambedu Market Road", "RD-040", "ANN", "sub_arterial", 3.1, 4,
     [[13.0720, 80.1950], [13.0700, 80.1900], [13.0680, 80.1850]], 63_000),
]

# (name, facility_type, district_code, lat, lng, contact, capacity)
FACILITIES: list[tuple[str, str, str, float, float, str, str]] = [
    ("Rajiv Gandhi Government General Hospital", "hospital", "EGM", 13.0810, 80.2760, "044-2530-5000", "2,772 beds"),
    ("Apollo Hospitals Greams Road", "hospital", "TEY", 13.0620, 80.2520, "044-2829-3333", "560 beds"),
    ("Government Kilpauk Medical College", "hospital", "EGM", 13.0790, 80.2420, "044-2836-4951", "1,200 beds"),
    ("Fortis Malar Hospital Adyar", "hospital", "ADY", 13.0080, 80.2580, "044-4289-2222", "180 beds"),
    ("Government Royapettah Hospital", "hospital", "MYL", 13.0530, 80.2650, "044-2848-3051", "800 beds"),
    ("Chettinad Hospital (OMR)", "hospital", "SHO", 12.8020, 80.2260, "044-4742-8300", "750 beds"),
    ("Chromepet Government Hospital", "hospital", "TAM", 12.9520, 80.1420, "044-2265-4324", "300 beds"),
    ("Sir Ivan Stedeford Hospital Ambattur", "hospital", "AMB", 13.1100, 80.1620, "044-2686-1235", "220 beds"),
    ("Stanley Medical College Hospital", "hospital", "ROY", 13.1080, 80.2870, "044-2528-1341", "1,280 beds"),
    ("MIOT International Manapakkam", "hospital", "GUI", 13.0180, 80.1830, "044-4200-2288", "1,000 beds"),
    ("Anna Salai Police Station", "police", "TEY", 13.0600, 80.2560, "044-2345-2100", "Traffic + Law & Order"),
    ("Adyar Police Station", "police", "ADY", 13.0040, 80.2550, "044-2441-2504", "Law & Order"),
    ("Anna Nagar Police Station", "police", "ANN", 13.0870, 80.2090, "044-2626-1300", "Law & Order"),
    ("T. Nagar Police Station", "police", "TNG", 13.0410, 80.2350, "044-2434-0300", "Law & Order + Traffic"),
    ("Mylapore Police Station", "police", "MYL", 13.0350, 80.2680, "044-2498-4300", "Law & Order"),
    ("Velachery Police Station", "police", "VEL", 12.9790, 80.2210, "044-2243-3100", "Law & Order"),
    ("Tambaram Police Station", "police", "TAM", 12.9240, 80.1170, "044-2226-2100", "Law & Order + Highway"),
    ("Ambattur Police Station", "police", "AMB", 13.1140, 80.1590, "044-2657-6100", "Law & Order"),
    ("Guindy Police Station", "police", "GUI", 13.0080, 80.2150, "044-2234-1400", "Traffic + Law & Order"),
    ("Sholinganallur Police Station", "police", "SHO", 12.9020, 80.2270, "044-2450-1100", "Law & Order + IT corridor"),
    ("Teynampet Fire Station", "fire", "TEY", 13.0450, 80.2440, "044-2434-0101", "4 engines"),
    ("Egmore Fire & Rescue Station", "fire", "EGM", 13.0770, 80.2600, "044-2819-0101", "5 engines"),
    ("Guindy Fire Station", "fire", "GUI", 13.0090, 80.2190, "044-2234-0101", "3 engines"),
    ("Tambaram Fire Station", "fire", "TAM", 12.9260, 80.1120, "044-2226-0101", "3 engines"),
    ("Royapuram Fire Station", "fire", "ROY", 13.1090, 80.2920, "044-2595-0101", "4 engines"),
]

# (name, code, head_officer, contact, description)
DEPARTMENTS: list[tuple[str, str, str, str, str]] = [
    ("Transport Department", "TRN", "Cmr. R. Selvakumar IAS", "044-2852-4417",
     "Road transport policy, permits, traffic engineering and road safety programs."),
    ("Greater Chennai Police", "POL", "Addl. CP S. Anitha IPS", "044-2345-2020",
     "Traffic enforcement, accident response and law & order across Greater Chennai."),
    ("Greater Chennai Corporation", "GCC", "Cmr. J. Radhakrishnan IAS", "044-2538-4520",
     "Municipal roads, street lighting, storm-water drains and ward-level maintenance."),
    ("Public Works Department", "PWD", "CE M. Karthikeyan", "044-2567-1200",
     "Construction and structural maintenance of bridges, flyovers and state roads."),
    ("Emergency Services (108)", "EMS", "Dir. Dr. P. Vasanthi", "108",
     "Ambulance dispatch, trauma care coordination and emergency medical response."),
    ("Smart City Mission Chennai", "SCM", "MD K. Prashant IAS", "044-2538-3614",
     "Integrated command centre, smart cameras, adaptive signals and IoT infrastructure."),
]

# (username, full_name, role, department_code, designation, email)
USERS: list[tuple[str, str, str, str, str, str]] = [
    ("admin", "Dr. A. Rajendran IAS", "admin", "TRN", "Commissioner — Road Safety", "admin@grsip.tn.gov.in"),
    ("officer", "S. Priya Dharshini", "officer", "POL", "Deputy Commissioner (Traffic)", "officer@grsip.tn.gov.in"),
    ("engineer", "M. Vijay Anand", "engineer", "PWD", "Executive Engineer (Highways)", "engineer@grsip.tn.gov.in"),
    ("operator", "K. Ramesh Babu", "operator", "SCM", "Command Centre Operator", "operator@grsip.tn.gov.in"),
    ("viewer", "T. Lakshmi Narayanan", "viewer", "GCC", "Zonal Review Officer", "viewer@grsip.tn.gov.in"),
]

DEMO_PASSWORD = "grsip@2026"

ROAD_ISSUE_TYPES = [
    # (issue_type, category, base_severity_weight)
    ("pothole", "road", 3),
    ("road_crack", "road", 2),
    ("waterlogging", "road", 3),
    ("road_obstacle", "road", 2),
    ("fallen_tree", "road", 4),
    ("road_debris", "road", 2),
    ("faded_lane_marking", "road", 1),
    ("construction_zone", "road", 2),
    ("broken_road_surface", "road", 3),
    ("road_blockage", "road", 4),
    ("broken_traffic_light", "infrastructure", 4),
    ("damaged_road_sign", "infrastructure", 2),
    ("street_light_failure", "infrastructure", 3),
    ("guard_rail_damage", "infrastructure", 3),
    ("divider_damage", "infrastructure", 3),
    ("signal_pole_damage", "infrastructure", 2),
]

ISSUE_RECOMMENDATIONS: dict[str, tuple[str, str]] = {
    # issue_type: (recommendation, suggested government action)
    "pothole": ("Patch or resurface the affected carriageway section.",
                "Issue work order to GCC road maintenance wing; barricade if depth exceeds 15 cm."),
    "road_crack": ("Seal cracks before monsoon to prevent water ingress and base failure.",
                   "Schedule crack-sealing under periodic maintenance; monitor for propagation."),
    "waterlogging": ("Clear blocked storm-water drains; regrade the low-lying stretch.",
                     "Alert GCC storm-water division; deploy pumps if depth exceeds 30 cm."),
    "road_obstacle": ("Remove obstruction and inspect the carriageway for damage.",
                      "Dispatch nearest patrol to clear the obstruction; verify lane reopening."),
    "fallen_tree": ("Remove fallen tree and inspect adjacent trees for stability.",
                    "Dispatch GCC tree-clearance crew with traffic diversion in place."),
    "road_debris": ("Sweep and clear debris; identify the source to prevent recurrence.",
                    "Assign mechanical sweeper; issue notice if construction spillage is confirmed."),
    "faded_lane_marking": ("Repaint lane markings with thermoplastic paint for night visibility.",
                           "Include stretch in the next road-marking contract cycle."),
    "construction_zone": ("Verify barricading, signage and lighting meet IRC:SP:55 standards.",
                          "Direct contractor to correct deficiencies within 48 hours."),
    "broken_road_surface": ("Mill and re-lay the damaged surface course.",
                            "Prioritize resurfacing tender; enforce lane closure until repaired."),
    "road_blockage": ("Establish diversion and clear the blockage immediately.",
                      "Activate traffic diversion plan; coordinate police and towing units."),
    "broken_traffic_light": ("Restore signal operation; deploy traffic police meanwhile.",
                             "Issue urgent repair order to signal-maintenance contractor (4-hour SLA)."),
    "damaged_road_sign": ("Replace damaged signage per IRC:67 specifications.",
                          "Add to signage-replacement work order for the corridor."),
    "street_light_failure": ("Restore street lighting to prevent night-time accident risk.",
                             "Notify GCC electrical wing; verify feeder pillar and cabling."),
    "guard_rail_damage": ("Replace deformed guard-rail sections to restore crash protection.",
                          "Issue PWD work order; install temporary delineators immediately."),
    "divider_damage": ("Repair median divider to prevent illegal U-turns and crossovers.",
                       "Schedule precast median replacement; add reflective markers."),
    "signal_pole_damage": ("Straighten or replace the leaning signal pole.",
                           "Inspect foundation; replace pole if structural integrity is compromised."),
}

COMPLAINT_CATEGORIES = [
    "Road Damage", "Pothole", "Broken Signal", "Road Block", "Street Light Failure",
    "Lane Damage", "Waterlogging", "Illegal Parking", "Missing Signage", "Noise/Encroachment",
]

CITIZEN_NAMES = [
    "R. Karthik", "S. Meena", "A. Ibrahim", "V. Lakshmi", "D. Joseph", "P. Senthil",
    "N. Fathima", "G. Ramya", "K. Arun Prasad", "B. Divya", "M. Suresh", "J. Angeline",
    "T. Manikandan", "H. Farhana", "C. Balaji", "S. Revathi", "E. Naveen", "L. Kavitha",
]

ENGINEERS = [
    "Er. S. Muthukumar", "Er. P. Deepa", "Er. R. Sathish", "Er. A. Jansi Rani",
    "Er. K. Venkatesh", "Er. M. Bhuvaneshwari", "Er. G. Prakash", "Er. D. Anbarasan",
]

# (reg_no, vehicle_type, department_code, driver_name)
FLEET: list[tuple[str, str, str, str]] = [
    ("TN-01-AM-1081", "ambulance", "EMS", "R. Mohan"),
    ("TN-01-AM-1082", "ambulance", "EMS", "S. Kannan"),
    ("TN-01-AM-1083", "ambulance", "EMS", "V. Prabhu"),
    ("TN-01-AM-1084", "ambulance", "EMS", "A. Riyaz"),
    ("TN-01-AM-1085", "ambulance", "EMS", "K. Dinesh"),
    ("TN-01-PV-2201", "police", "POL", "SI M. Ravi"),
    ("TN-01-PV-2202", "police", "POL", "SI D. Kumar"),
    ("TN-01-PV-2203", "police", "POL", "HC P. Ilango"),
    ("TN-01-PV-2204", "police", "POL", "SI R. Vimala"),
    ("TN-01-PV-2205", "police", "POL", "HC S. Ganesh"),
    ("TN-01-PV-2206", "police", "POL", "SI T. Aravind"),
    ("TN-01-GB-3301", "bus", "TRN", "G. Murugan"),
    ("TN-01-GB-3302", "bus", "TRN", "L. Selvam"),
    ("TN-01-GB-3303", "bus", "TRN", "N. Rajesh"),
    ("TN-01-GB-3304", "bus", "TRN", "B. Kumar"),
    ("TN-01-IV-4401", "inspection", "PWD", "Er. C. Saravanan"),
    ("TN-01-IV-4402", "inspection", "PWD", "Er. V. Nithya"),
    ("TN-01-IV-4403", "inspection", "GCC", "Er. S. Pandian"),
    ("TN-01-IV-4404", "inspection", "SCM", "Tech. R. Ashok"),
    ("TN-01-IV-4405", "inspection", "TRN", "Er. M. Devi"),
]

ASSET_TYPES = [
    # (asset_type, name_prefix, count_target)
    ("traffic_signal", "Traffic Signal", 30),
    ("street_light", "Street Light Cluster", 40),
    ("cctv_camera", "CCTV Camera", 25),
    ("bridge", "Bridge / Flyover", 12),
    ("guard_rail", "Guard Rail Section", 18),
    ("road_sign", "Road Sign Gantry", 25),
]

BRIDGE_NAMES = [
    "Kathipara Grade Separator", "Gemini Flyover", "Anna Flyover", "Adyar Bridge",
    "Napier Bridge", "Basin Bridge", "Velachery Flyover", "Vadapalani Flyover",
    "Koyambedu Flyover", "Perambur Rail Overbridge", "Thiru Vi Ka Bridge", "Maduravoyal Flyover",
]
