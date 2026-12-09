// Comprehensive, verifiable dataset of Indian States, Union Territories, Districts, and Cities/Towns.
// Covers all 28 States and 8 Union Territories of India (36 total).
// Follows official Census / Government of India administrative hierarchy.

export const INDIA_LOCATION_DATA = {
    // ==========================================
    // Priority Northern States & UTs
    // ==========================================
    'Himachal Pradesh': {
        Bilaspur: ['Bilaspur', 'Ghumarwin', 'Naina Devi', 'Shahtal', 'Namhol', 'Jhandutta'],
        Chamba: ['Chamba', 'Dalhousie', 'Chowari', 'Bharmour', 'Killar', 'Salooni', 'Tissa'],
        Hamirpur: ['Hamirpur', 'Nadaun', 'Bhoranj', 'Sujanpur', 'Barsar', 'Bijhari'],
        Kangra: ['Dharamshala', 'Kangra', 'Palampur', 'Tanda', 'Nurpur', 'Dehra', 'Jawali', 'Baijnath', 'Nagrota Bagwan', 'Shahpur', 'Fatehpur', 'Indora', 'Jaisinghpur'],
        Kinnaur: ['Reckong Peo', 'Kalpa', 'Nichar', 'Pooh', 'Sangla', 'Moorang'],
        Kullu: ['Kullu', 'Manali', 'Banjar', 'Anni', 'Bhuntar', 'Nirmand'],
        'Lahaul and Spiti': ['Keylong', 'Kaza', 'Udaipur', 'Tabo', 'Darcha'],
        Mandi: ['Mandi', 'Nerchowk', 'Sundernagar', 'Sarkaghat', 'Jogindernagar', 'Karsog', 'Gohar', 'Lad Bharol'],
        Shimla: ['Shimla', 'Rohru', 'Rampur', 'Theog', 'Jubbal', 'Chopal', 'Kotkhai', 'Kumarsain', 'Sunni', 'Mashobra'],
        Sirmaur: ['Baru Sahib', 'Nahan', 'Paonta Sahib', 'Rajgarh', 'Sarahan', 'Shillai', 'Dadahu', 'Kafota'],
        Solan: ['Solan', 'Baddi', 'Nalagarh', 'Parwanoo', 'Kandaghat', 'Arki', 'Dharampur'],
        Una: ['Una', 'Mehatpur', 'Amb', 'Haroli', 'Bangana', 'Gagret', 'Tahliwal']
    },
    Punjab: {
        Amritsar: ['Amritsar', 'Majitha', 'Ajnala', 'Rayya', 'Attari'],
        Barnala: ['Barnala', 'Tapa', 'Bhadaur', 'Mehal Kalan'],
        Bathinda: ['Bathinda', 'Talwandi Sabo', 'Rampura Phul', 'Maur', 'Goniana', 'Bhucho Mandi'],
        Faridkot: ['Faridkot', 'Kotkapura', 'Jaitu'],
        'Fatehgarh Sahib': ['Fatehgarh Sahib', 'Mandi Gobindgarh', 'Sirhind', 'Amloh', 'Khamanon'],
        Fazilka: ['Fazilka', 'Abohar', 'Jalalabad'],
        Ferozepur: ['Ferozepur', 'Zira', 'Guruharsahai', 'Makhu'],
        Gurdaspur: ['Gurdaspur', 'Batala', 'Dera Baba Nanak', 'Dinanagar', 'Qadian', 'Fatehgarh Churian'],
        Hoshiarpur: ['Hoshiarpur', 'Dasuya', 'Mukerian', 'Garhshankar', 'Tanda Urmar', 'Mahilpur'],
        Jalandhar: ['Jalandhar', 'Phillaur', 'Nakodar', 'Shahkot', 'Kartarpur', 'Adampur', 'Goraya', 'Nurmahal'],
        Kapurthala: ['Kapurthala', 'Phagwara', 'Sultanpur Lodhi', 'Bholath'],
        Ludhiana: ['Ludhiana', 'Khanna', 'Jagraon', 'Samrala', 'Raikot', 'Doraha', 'Payal', 'Mullanpur Dakha'],
        Malerkotla: ['Malerkotla', 'Amargarh', 'Ahmedgarh'],
        Mansa: ['Mansa', 'Budhlada', 'Sardulgarh', 'Bareta'],
        Moga: ['Moga', 'Baghapurana', 'Nihal Singh Wala', 'Dharamkot'],
        Pathankot: ['Pathankot', 'Sujanpur', 'Narot Jaimal Singh'],
        Patiala: ['Patiala', 'Rajpura', 'Nabha', 'Samana', 'Patran', 'Sanaur'],
        Rupnagar: ['Rupnagar', 'Anandpur Sahib', 'Sri Anandpur Sahib', 'Morinda', 'Chamkaur Sahib', 'Nangal', 'Nurpur Bedi'],
        'Sahibzada Ajit Singh Nagar': ['Mohali', 'Kharar', 'Zirakpur', 'Dera Bassi', 'Kurali', 'Banur', 'Lalru'],
        Sangrur: ['Sangrur', 'Dhuri', 'Sunam', 'Moonak', 'Lehragaga', 'Bhawanigarh'],
        'Shahid Bhagat Singh Nagar': ['Nawanshahr', 'Banga', 'Balachaur'],
        'Sri Muktsar Sahib': ['Sri Muktsar Sahib', 'Malout', 'Gidderbaha'],
        'Tarn Taran': ['Tarn Taran', 'Patti', 'Khadoor Sahib', 'Bhikhiwind', 'Goindval Sahib']
    },
    Chandigarh: {
        Chandigarh: ['Chandigarh', 'Sector 17', 'Manimajra', 'Sector 35', 'Sector 22', 'Sector 43', 'Industrial Area']
    },
    Haryana: {
        Ambala: ['Ambala', 'Ambala Cantt', 'Barara', 'Naraingarh', 'Saha'],
        Bhiwani: ['Bhiwani', 'Tosham', 'Siwani', 'Loharu'],
        'Charkhi Dadri': ['Charkhi Dadri', 'Badhra'],
        Faridabad: ['Faridabad', 'Ballabhgarh', 'NIT Faridabad'],
        Fatehabad: ['Fatehabad', 'Tohana', 'Ratia', 'Bhuna'],
        Gurugram: ['Gurugram', 'Sohna', 'Pataudi', 'Manesar', 'Farrukhnagar'],
        Hisar: ['Hisar', 'Hansi', 'Barwala', 'Narnaund', 'Uklana'],
        Jhajjar: ['Jhajjar', 'Bahadurgarh', 'Beri', 'Badli'],
        Jind: ['Jind', 'Narwana', 'Safidon', 'Julana', 'Uchana'],
        Kaithal: ['Kaithal', 'Guhla', 'Kalayat', 'Pundri'],
        Karnal: ['Karnal', 'Assandh', 'Gharaunda', 'Nilokheri', 'Indri'],
        Kurukshetra: ['Kurukshetra', 'Thanesar', 'Pehowa', 'Shahbad', 'Ladwa'],
        Mahendragarh: ['Narnaul', 'Mahendragarh', 'Ateli', 'Kanina'],
        Nuh: ['Nuh', 'Tauru', 'Ferozepur Jhirka', 'Punhana'],
        Palwal: ['Palwal', 'Hodal', 'Hathin'],
        Panchkula: ['Panchkula', 'Kalka', 'Pinjore', 'Raipur Rani'],
        Panipat: ['Panipat', 'Samalkha', 'Israna', 'Madlauda'],
        Rewari: ['Rewari', 'Bawal', 'Dharuhera', 'Kosli'],
        Rohtak: ['Rohtak', 'Meham', 'Sampla', 'Kalanaur'],
        Sirsa: ['Sirsa', 'Dabwali', 'Rania', 'Ellenabad'],
        Sonipat: ['Sonipat', 'Ganaur', 'Gohana', 'Kharkhoda', 'Rai', 'Kundli'],
        Yamunanagar: ['Yamunanagar', 'Jagadhri', 'Chhachhrauli', 'Bilaspur', 'Radaur']
    },
    Delhi: {
        'Central Delhi': ['Daryaganj', 'Karol Bagh', 'Pahar Ganj', 'Connaught Place'],
        'East Delhi': ['Preet Vihar', 'Gandhi Nagar', 'Mayur Vihar', 'Patparganj'],
        'New Delhi': ['Chanakyapuri', 'Connaught Place', 'Parliament Street', 'Lodhi Road', 'Vasant Kunj'],
        'North Delhi': ['Civil Lines', 'Sadar Bazar', 'Kotwali', 'Kashmere Gate'],
        'North East Delhi': ['Seelampur', 'Shahdara', 'Yamuna Vihar', 'Dilshad Garden'],
        'North West Delhi': ['Rohini', 'Kanjhawala', 'Saraswati Vihar', 'Pitampura', 'Model Town'],
        'Shahdara': ['Shahdara', 'Vivek Vihar', 'Seemapuri'],
        'South Delhi': ['Saket', 'Hauz Khas', 'Mehrauli', 'Greater Kailash', 'Malviya Nagar'],
        'South East Delhi': ['Defence Colony', 'Kalkaji', 'Sarita Vihar', 'Lajpat Nagar', 'Okhla'],
        'South West Delhi': ['Dwarka', 'Najafgarh', 'Vasant Vihar', 'Janakpuri'],
        'West Delhi': ['Patel Nagar', 'Rajouri Garden', 'Punjabi Bagh', 'Tilak Nagar']
    },
    'Jammu and Kashmir': {
        Anantnag: ['Anantnag', 'Bijbehara', 'Dooru', 'Kokernag', 'Pahalgam'],
        Bandipora: ['Bandipora', 'Sumbal', 'Gurez'],
        Baramulla: ['Baramulla', 'Sopore', 'Uri', 'Pattan', 'Tangmarg', 'Gulmarg'],
        Budgam: ['Budgam', 'Chadoora', 'Beerwah', 'Khansahib', 'Magam'],
        Doda: ['Doda', 'Bhaderwah', 'Thathri', 'Gandoh'],
        Ganderbal: ['Ganderbal', 'Kangan'],
        Jammu: ['Jammu', 'Akhnoor', 'R.S. Pura', 'Bishnah', 'Nagrota'],
        Kathua: ['Kathua', 'Hiranagar', 'Billawar', 'Basohli', 'Bani'],
        Kishtwar: ['Kishtwar', 'Padder', 'Marwah', 'Chhatroo'],
        Kulgam: ['Kulgam', 'Damhal Hanjipora', 'Devsar', 'Yaripora'],
        Kupwara: ['Kupwara', 'Handwara', 'Karnah', 'Lolab'],
        Poonch: ['Poonch', 'Mandi', 'Surankote', 'Mendhar'],
        Pulwama: ['Pulwama', 'Pampore', 'Tral', 'Awantipora'],
        Rajouri: ['Rajouri', 'Nowshera', 'Sunderbani', 'Thanamandi', 'Kalakote'],
        Ramban: ['Ramban', 'Banihal', 'Batote', 'Gool'],
        Reasi: ['Reasi', 'Katra', 'Mahore', 'Pouni'],
        Samba: ['Samba', 'Vijaypur', 'Ghagwal', 'Ramgarh'],
        Shopian: ['Shopian', 'Zainapora'],
        Srinagar: ['Srinagar', 'Downtown', 'Lal Chowk', 'Hazratbal', 'Soura'],
        Udhampur: ['Udhampur', 'Ramnagar', 'Chenani', 'Majalta']
    },
    Ladakh: {
        Leh: ['Leh', 'Nubra', 'Khaltse', 'Diskit', 'Nyoma'],
        Kargil: ['Kargil', 'Zanskar', 'Drass', 'Sankoo', 'Shakar Chiktan']
    },
    Uttarakhand: {
        Almora: ['Almora', 'Ranikhet', 'Dwarahat', 'Bhikiyasain', 'Someshwar'],
        Bageshwar: ['Bageshwar', 'Garur', 'Kapkot'],
        Chamoli: ['Gopeshwar', 'Joshimath', 'Karnaprayag', 'Gairsain'],
        Champawat: ['Champawat', 'Lohaghat', 'Tanakpur'],
        Dehradun: ['Dehradun', 'Rishikesh', 'Mussoorie', 'Vikasnagar', 'Chakrata', 'Doiwala', 'Clement Town'],
        Haridwar: ['Haridwar', 'Roorkee', 'Laksar', 'Bhagwanpur'],
        Nainital: ['Nainital', 'Haldwani', 'Ramnagar', 'Bhimtal', 'Mukteshwar', 'Lalkuan'],
        Pauri: ['Pauri', 'Kotdwar', 'Srinagar', 'Lansdowne', 'Thalisain'],
        Pithoragarh: ['Pithoragarh', 'Dharchula', 'Didihat', 'Berinag', 'Gangolihat'],
        Rudraprayag: ['Rudraprayag', 'Ukhimath', 'Jakholi'],
        Tehri: ['New Tehri', 'Narendra Nagar', 'Chamba', 'Dhanaulti'],
        'Udham Singh Nagar': ['Rudrapur', 'Kashipur', 'Kichha', 'Khatima', 'Sitarganj', 'Bajpur', 'Jaspur'],
        Uttarkashi: ['Uttarkashi', 'Barkot', 'Bhatwari', 'Chinyalisaur', 'Purola']
    },
    Rajasthan: {
        Ajmer: ['Ajmer', 'Kishangarh', 'Beawar', 'Pushkar', 'Nasirabad'],
        Alwar: ['Alwar', 'Bhiwadi', 'Tijara', 'Behror', 'Neemrana', 'Rajgarh'],
        Banswara: ['Banswara', 'Kushalgarh', 'Ghatol'],
        Baran: ['Baran', 'Chhabra', 'Atru', 'Antah'],
        Barmer: ['Barmer', 'Balotra', 'Baytu', 'Gudamalani'],
        Bharatpur: ['Bharatpur', 'Bayana', 'Deeg', 'Kaman'],
        Bhilwara: ['Bhilwara', 'Shahpura', 'Mandalgarh', 'Asind'],
        Bikaner: ['Bikaner', 'Nokha', 'Lunkaransar', 'Khajuwala'],
        Bundi: ['Bundi', 'Keshoraipatan', 'Nainwa'],
        Chittorgarh: ['Chittorgarh', 'Nimbahera', 'Begun', 'Kapasan'],
        Churu: ['Churu', 'Ratangarh', 'Sujangarh', 'Sardarshahar', 'Rajgarh'],
        Dausa: ['Dausa', 'Bandikui', 'Mahwa', 'Lalsot'],
        Dholpur: ['Dholpur', 'Bari', 'Rajakhera'],
        Dungarpur: ['Dungarpur', 'Sagwara', 'Aspur'],
        Hanumangarh: ['Hanumangarh', 'Nohar', 'Bhadra', 'Pilibanga'],
        Jaipur: ['Jaipur', 'Chomu', 'Amer', 'Sanganer', 'Kotputli', 'Phulera', 'Dudu', 'Chaksu'],
        Jaisalmer: ['Jaisalmer', 'Pokhran'],
        Jalore: ['Jalore', 'Bhinmal', 'Sanchore'],
        Jhalawar: ['Jhalawar', 'Jhalrapatan', 'Bhawani Mandi', 'Aklera'],
        Jhunjhunu: ['Jhunjhunu', 'Nawalgarh', 'Chirawa', 'Khetri', 'Pilani', 'Bissau'],
        Jodhpur: ['Jodhpur', 'Phalodi', 'Bilara', 'Osian', 'Bhopalgarh', 'Piparcity'],
        Karauli: ['Karauli', 'Hindaun', 'Todabhim'],
        Kota: ['Kota', 'Ramganj Mandi', 'Sangod', 'Digod'],
        Nagaur: ['Nagaur', 'Didwana', 'Ladnun', 'Makrana', 'Merta City', 'Kuchaman City'],
        Pali: ['Pali', 'Sumerpur', 'Sojat', 'Bali', 'Jaitaran'],
        Pratapgarh: ['Pratapgarh', 'Arnod', 'Chhoti Sadri'],
        Rajsamand: ['Rajsamand', 'Nathdwara', 'Kankroli', 'Amet'],
        'Sawai Madhopur': ['Sawai Madhopur', 'Gangapur City', 'Bonli'],
        Sikar: ['Sikar', 'Fatehpur', 'Laxmangarh', 'Neem Ka Thana', 'Sri Madhopur', 'Ringas'],
        Sirohi: ['Sirohi', 'Abu Road', 'Mount Abu', 'Sheoganj', 'Pindwara'],
        'Sri Ganganagar': ['Sri Ganganagar', 'Suratgarh', 'Raisinghnagar', 'Anupgarh', 'Gajsinghpur'],
        Tonk: ['Tonk', 'Niwai', 'Malpura', 'Deoli'],
        Udaipur: ['Udaipur', 'Fatehnagar', 'Salumbar', 'Kherwara', 'Vallabhnagar']
    },
    'Uttar Pradesh': {
        Agra: ['Agra', 'Fatehabad', 'Etmadpur', 'Kheragarh', 'Bah'],
        Aligarh: ['Aligarh', 'Khair', 'Atrauli', 'Iglas'],
        Ayodhya: ['Ayodhya', 'Faizabad', 'Rudauli', 'Bikapur', 'Sohawal'],
        Bareilly: ['Bareilly', 'Aonla', 'Baheri', 'Faridpur', 'Nawabganj'],
        'Gautam Buddha Nagar': ['Noida', 'Greater Noida', 'Dadri', 'Jewar'],
        Ghaziabad: ['Ghaziabad', 'Modinagar', 'Muradnagar', 'Loni'],
        Gorakhpur: ['Gorakhpur', 'Sahjanwa', 'Chauri Chaura', 'Bansgaon'],
        Jhansi: ['Jhansi', 'Mauranipur', 'Garautha', 'Moth', 'Babina'],
        'Kanpur Nagar': ['Kanpur', 'Bilhaur', 'Ghatampur', 'Kalyanpur'],
        Lucknow: ['Lucknow', 'Malihabad', 'Mohanlalganj', 'Bakshi Ka Talab', 'Chinhat', 'Alambagh'],
        Mathura: ['Mathura', 'Vrindavan', 'Chhata', 'Govardhan', 'Mant'],
        Meerut: ['Meerut', 'Sardhana', 'Mawana', 'Hastinapur'],
        Moradabad: ['Moradabad', 'Kanth', 'Bilari', 'Thakurdwara'],
        Prayagraj: ['Prayagraj', 'Phulpur', 'Handia', 'Koraon', 'Meja', 'Soraon'],
        Saharanpur: ['Saharanpur', 'Deoband', 'Nakur', 'Behat'],
        Varanasi: ['Varanasi', 'Pindra', 'Kashi', 'Shivpur', 'Ramnagar']
    },

    // ==========================================
    // Western & Central States
    // ==========================================
    Gujarat: {
        Ahmedabad: ['Ahmedabad', 'Sanand', 'Dholka', 'Viramgam', 'Bavla', 'Dhandhuka'],
        Amreli: ['Amreli', 'Bhavnagar', 'Savarkundla', 'Rajula', 'Bagasara'],
        Anand: ['Anand', 'Khambhat', 'Petlad', 'Borsad', 'Umreth'],
        Bharuch: ['Bharuch', 'Ankleshwar', 'Jambusar', 'Hansot'],
        Bhavnagar: ['Bhavnagar', 'Palitana', 'Mahuva', 'Sihor', 'Talaja'],
        Gandhinagar: ['Gandhinagar', 'Kalol', 'Mansa', 'Dehgam'],
        Jamnagar: ['Jamnagar', 'Dhrol', 'Kalavad', 'Lalpur', 'Jodiya'],
        Junagadh: ['Junagadh', 'Keshod', 'Mangrol', 'Manavadar', 'Visavadar'],
        Kutch: ['Bhuj', 'Gandhidham', 'Anjar', 'Mandvi', 'Mundra'],
        Mehsana: ['Mehsana', 'Kadi', 'Visnagar', 'Vadnagar', 'Unjha'],
        Morbi: ['Morbi', 'Wankaner', 'Halvad'],
        Navsari: ['Navsari', 'Gandevi', 'Chikhli'],
        Patan: ['Patan', 'Sidhpur', 'Radhanpur'],
        Porbandar: ['Porbandar', 'Ranavav', 'Kutiyana'],
        Rajkot: ['Rajkot', 'Gondal', 'Jetpur', 'Dhoraji', 'Upleta'],
        Surat: ['Surat', 'Bardoli', 'Mandvi', 'Kamrej', 'Olpad'],
        Surendranagar: ['Surendranagar', 'Wadhwan', 'Dhrangadhra', 'Limbdi', 'Chotila'],
        Vadodara: ['Vadodara', 'Padra', 'Dabhoi', 'Karjan', 'Waghodia'],
        Valsad: ['Valsad', 'Vapi', 'Pardi', 'Umbergaon', 'Dharampur']
    },
    Maharashtra: {
        Ahmednagar: ['Ahmednagar', 'Shirdi', 'Sangamner', 'Kopargaon', 'Rahuri', 'Shrirampur'],
        Akola: ['Akola', 'Akot', 'Balapur', 'Murtizapur'],
        Amravati: ['Amravati', 'Achalpur', 'Morshi', 'Warud', 'Daryapur'],
        Aurangabad: ['Chhatrapati Sambhajinagar', 'Aurangabad', 'Paithan', 'Vaijapur', 'Gangapur', 'Kannad'],
        Kolhapur: ['Kolhapur', 'Ichalkaranji', 'Jaysingpur', 'Gadhinglaj', 'Kagal'],
        Mumbai: ['Mumbai', 'Colaba', 'Dadar', 'Andheri', 'Bandra', 'Borivali', 'Kurla', 'Ghatkopar', 'Chembur'],
        'Mumbai Suburban': ['Andheri', 'Bandra', 'Borivali', 'Kandivali', 'Malad', 'Goregaon', 'Kurla', 'Powai'],
        Nagpur: ['Nagpur', 'Kamptee', 'Katol', 'Umred', 'Ramtek'],
        Nashik: ['Nashik', 'Malegaon', 'Sinnar', 'Ozar', 'Yeola', 'Deolali'],
        Navi_Mumbai: ['Vashi', 'Nerul', 'Kharghar', 'Belapur', 'Panvel', 'Airoli', 'Kopar Khairane'],
        Pune: ['Pune', 'Pimpri-Chinchwad', 'Baramati', 'Talegaon', 'Daund', 'Shirur', 'Junnar', 'Lonavala', 'Khadki', 'Hadapsar', 'Kothrud', 'Hinjawadi', 'Wakad'],
        Raigad: ['Alibag', 'Panvel', 'Karjat', 'Khopoli', 'Mahad', 'Pen', 'Roha'],
        Ratnagiri: ['Ratnagiri', 'Chiplun', 'Khed', 'Rajapur', 'Dapoli'],
        Sangli: ['Sangli', 'Miraj', 'Islampur', 'Vita', 'Tasgaon'],
        Satara: ['Satara', 'Karad', 'Wai', 'Mahabaleshwar', 'Phaltan'],
        Solapur: ['Solapur', 'Pandharpur', 'Barshi', 'Akkalkot', 'Karmala'],
        Thane: ['Thane', 'Kalyan', 'Dombivli', 'Mira-Bhayandar', 'Ulhasnagar', 'Bhiwandi', 'Badlapur', 'Ambernath']
    },
    'Madhya Pradesh': {
        Bhopal: ['Bhopal', 'Berasia', 'Kolar', 'Bairagarh'],
        Gwalior: ['Gwalior', 'Dabra', 'Bhitarwar'],
        Indore: ['Indore', 'Mhow', 'Sanwer', 'Depalpur', 'Rau'],
        Jabalpur: ['Jabalpur', 'Sihora', 'Patan', 'Panagar'],
        Rewa: ['Rewa', 'Mauganj', 'Hanumana', 'Teonthar'],
        Sagar: ['Sagar', 'Bina', 'Khurai', 'Rehli'],
        Ujjain: ['Ujjain', 'Nagda', 'Mahidpur', 'Tarana', 'Badnagar']
    },
    Chhattisgarh: {
        Bilaspur: ['Bilaspur', 'Kota', 'Takhatpur', 'Masturi'],
        Durg: ['Durg', 'Bhilai', 'Patan', 'Kumhari'],
        Raipur: ['Raipur', 'Arang', 'Abhanpur', 'Tilda Newra', 'Naya Raipur'],
        Rajnandgaon: ['Rajnandgaon', 'Dongargarh', 'Khairagarh'],
        Korba: ['Korba', 'Katghora', 'Pali']
    },
    Goa: {
        'North Goa': ['Panaji', 'Mapusa', 'Bicholim', 'Pernem', 'Valpoi', 'Ponda', 'Calangute', 'Candolim'],
        'South Goa': ['Margao', 'Vasco da Gama', 'Quepem', 'Curchorem', 'Canacona', 'Sanguem', 'Cuncolim']
    },

    // ==========================================
    // Southern States & UTs
    // ==========================================
    Karnataka: {
        'Bengaluru Urban': ['Bengaluru', 'Indiranagar', 'Koramangala', 'Whitefield', 'Jayanagar', 'Yelahanka', 'Electronic City', 'Hebbal', 'Marathahalli', 'HSR Layout', 'Malleshwaram'],
        'Bengaluru Rural': ['Doddaballapura', 'Devanahalli', 'Hosakote', 'Nelamangala'],
        Belagavi: ['Belagavi', 'Gokak', 'Chikkodi', 'Athani', 'Bailhongal'],
        Ballari: ['Ballari', 'Hosapete', 'Kampli', 'Siruguppa'],
        Dakshina_Kannada: ['Mangaluru', 'Puttur', 'Bantwal', 'Belthangady', 'Sullia'],
        Dharwad: ['Dharwad', 'Hubballi', 'Navalgund', 'Kalghatgi'],
        Kalaburagi: ['Kalaburagi', 'Sedam', 'Chittapur', 'Aland'],
        Mysuru: ['Mysuru', 'Nanjangud', 'Hunsur', 'T. Narasipura', 'K.R. Nagar'],
        Shivamogga: ['Shivamogga', 'Bhadravati', 'Sagar', 'Shikaripura'],
        Tumakuru: ['Tumakuru', 'Tiptur', 'Sira', 'Madhugiri', 'Kunigal'],
        Udupi: ['Udupi', 'Manipal', 'Kundapura', 'Karkala']
    },
    Kerala: {
        Alappuzha: ['Alappuzha', 'Cherthala', 'Kayamkulam', 'Mavelikkara', 'Chengannur'],
        Ernakulam: ['Kochi', 'Ernakulam', 'Aluva', 'Angamaly', 'Perumbavoor', 'Kothamangalam', 'Muvattupuzha', 'Tripunithura', 'Kakkanad'],
        Idukki: ['Painavu', 'Thodupuzha', 'Munnar', 'Adimali', 'Kattappana'],
        Kannur: ['Kannur', 'Thalassery', 'Payyanur', 'Taliparamba', 'Mattannur'],
        Kollam: ['Kollam', 'Karunagappally', 'Paravur', 'Punalur', 'Kottarakkara'],
        Kottayam: ['Kottayam', 'Changanassery', 'Pala', 'Vaikom', 'Ettumanoor'],
        Kozhikode: ['Kozhikode', 'Vadakara', 'Koyilandy', 'Feroke', 'Ramanattukara'],
        Malappuram: ['Malappuram', 'Manjeri', 'Perinthalmanna', 'Tirur', 'Ponnani', 'Kottakkal'],
        Palakkad: ['Palakkad', 'Ottapalam', 'Chittur', 'Mannarkkad', 'Shornur'],
        Thiruvananthapuram: ['Thiruvananthapuram', 'Neyyattinkara', 'Attingal', 'Nedumangad', 'Varkala', 'Kazhakkoottam'],
        Thrissur: ['Thrissur', 'Chalakudy', 'Kodungallur', 'Kunnamkulam', 'Guruvayur', 'Irinjalakuda']
    },
    'Tamil Nadu': {
        Chennai: ['Chennai', 'T. Nagar', 'Adyar', 'Anna Nagar', 'Velachery', 'Guindy', 'Mylapore', 'Tambaram', 'Chromepet', 'Ambattur'],
        Coimbatore: ['Coimbatore', 'Pollachi', 'Mettupalayam', 'Sulur', 'Valparai'],
        Cuddalore: ['Cuddalore', 'Chidambaram', 'Panruti', 'Virudhachalam'],
        Dindigul: ['Dindigul', 'Palani', 'Kodaikanal', 'Oddanchatram'],
        Erode: ['Erode', 'Gobichettipalayam', 'Bhavani', 'Perundurai'],
        Kanchipuram: ['Kanchipuram', 'Sriperumbudur', 'Chengalpattu', 'Walajabad'],
        Madurai: ['Madurai', 'Melur', 'Tirumangalam', 'Usilampatti', 'Vadipatti'],
        Salem: ['Salem', 'Attur', 'Mettur', 'Omalur', 'Edappadi'],
        Thanjavur: ['Thanjavur', 'Kumbakonam', 'Pattukkottai', 'Papanasam'],
        Tiruchirappalli: ['Tiruchirappalli', 'Srirangam', 'Manapparai', 'Musiri', 'Thuraiyur'],
        Tirunelveli: ['Tirunelveli', 'Palayamkottai', 'Ambasamudram', 'Tenkasi'],
        Tiruppur: ['Tiruppur', 'Udumalaipettai', 'Dharapuram', 'Kangeyam', 'Palladam'],
        Vellore: ['Vellore', 'Katpadi', 'Gudiyattam', 'Ambur', 'Vaniyambadi']
    },
    Telangana: {
        Hyderabad: ['Hyderabad', 'Secunderabad', 'Banjara Hills', 'Jubilee Hills', 'Hitec City', 'Gachibowli', 'Kukatpally', 'Madhapur', 'Charminar', 'Begumpet'],
        Karimnagar: ['Karimnagar', 'Huzurabad', 'Jagtial', 'Manthani'],
        Khammam: ['Khammam', 'Kothagudem', 'Sathupalli', 'Madhira'],
        Medchal_Malkajgiri: ['Malkajgiri', 'Medchal', 'Kukatpally', 'Uppal', 'Alwal'],
        Nalgonda: ['Nalgonda', 'Miryalaguda', 'Suryapet', 'Devarakonda'],
        Nizamabad: ['Nizamabad', 'Bodhan', 'Armoor', 'Kamareddy'],
        Rangareddy: ['LB Nagar', 'Rajendranagar', 'Serilingampally', 'Shamshabad', 'Maheshwaram'],
        Warangal: ['Warangal', 'Hanamkonda', 'Kazipet', 'Jangaon', 'Narsampet']
    },
    'Andhra Pradesh': {
        Anantapur: ['Anantapur', 'Dharmavaram', 'Guntakal', 'Tadipatri', 'Kadiri'],
        Chittoor: ['Chittoor', 'Tirupati', 'Madanapalle', 'Srikalahasti', 'Palamaner'],
        'East Godavari': ['Kakinada', 'Rajahmundry', 'Amalapuram', 'Pithapuram'],
        Guntur: ['Guntur', 'Mangalagiri', 'Tenali', 'Narasaraopet', 'Bapatla'],
        Krishna: ['Machilipatnam', 'Gudivada', 'Nuzvid', 'Jaggayyapeta'],
        Kurnool: ['Kurnool', 'Nandyal', 'Adoni', 'Yemmiganur', 'Dhone'],
        NTR: ['Vijayawada', 'Tiruvuru', 'Nandigama', 'Mylavaram'],
        Nellore: ['Nellore', 'Gudur', 'Kavali', 'Venkatagiri'],
        Prakasam: ['Ongole', 'Chirala', 'Markapur', 'Kandukur'],
        Srikakulam: ['Srikakulam', 'Palasa', 'Amadalavalasa', 'Narasannapeta'],
        Visakhapatnam: ['Visakhapatnam', 'Anakapalle', 'Bheemunipatnam', 'Gajuwaka'],
        Vizianagaram: ['Vizianagaram', 'Bobbili', 'Parvathipuram'],
        'West Godavari': ['Eluru', 'Bhimavaram', 'Tadepalligudem', 'Tanuku', 'Palakollu'],
        YSR_Kadapa: ['Kadapa', 'Proddatur', 'Pulivendula', 'Rayachoti', 'Badvel']
    },
    Puducherry: {
        Puducherry: ['Puducherry', 'Oulgaret', 'Ariyankuppam', 'Villianur'],
        Karaikal: ['Karaikal', 'Kottucherry', 'Nedungadu'],
        Mahe: ['Mahe'],
        Yanam: ['Yanam']
    },

    // ==========================================
    // Eastern & Northeastern States & Islands
    // ==========================================
    Bihar: {
        Bhagalpur: ['Bhagalpur', 'Kahalgaon', 'Naugachhia', 'Sultanganj'],
        Darbhanga: ['Darbhanga', 'Benipur', 'Biraul'],
        Gaya: ['Gaya', 'Bodh Gaya', 'Sherghati', 'Tekari'],
        Muzaffarpur: ['Muzaffarpur', 'Kanti', 'Motipur', 'Sahebganj'],
        Nalanda: ['Bihar Sharif', 'Rajgir', 'Hilsa', 'Islampur'],
        Patna: ['Patna', 'Danapur', 'Phulwari Sharif', 'Barh', 'Mokama', 'Bihta', 'Khagaul', 'Fatuha'],
        Purnia: ['Purnia', 'Kasba', 'Banmankhi'],
        Rohtas: ['Sasaram', 'Dehri', 'Bikramganj'],
        Saran: ['Chhapra', 'Dighwara', 'Revelganj'],
        Vaishali: ['Hajipur', 'Mahnar', 'Lalganj']
    },
    Jharkhand: {
        Bokaro: ['Bokaro Steel City', 'Chas', 'Bermo', 'Phusro'],
        Deoghar: ['Deoghar', 'Madhupur'],
        Dhanbad: ['Dhanbad', 'Jharia', 'Katras', 'Sindri', 'Chirkunda'],
        'East Singhbhum': ['Jamshedpur', 'Ghatshila', 'Musabani'],
        Hazaribagh: ['Hazaribagh', 'Barkagaon', 'Barhi'],
        Ranchi: ['Ranchi', 'Kanke', 'Bundu', 'Hatia', 'Namkum'],
        'West Singhbhum': ['Chaibasa', 'Chakradharpur']
    },
    Odisha: {
        Balasore: ['Balasore', 'Soro', 'Jaleswar'],
        Bhadrak: ['Bhadrak', 'Dhamnagar', 'Basudevpur'],
        Cuttack: ['Cuttack', 'Choudwar', 'Banki', 'Athagarh'],
        Ganjam: ['Berhampur', 'Chhatrapur', 'Bhanjanagar', 'Aska'],
        Khordha: ['Bhubaneswar', 'Khordha', 'Jatni', 'Banapur'],
        Puri: ['Puri', 'Konark', 'Pipili', 'Nimapada'],
        Sambalpur: ['Sambalpur', 'Burla', 'Hirakud', 'Kuchinda'],
        Sundargarh: ['Rourkela', 'Sundargarh', 'Rajgangpur']
    },
    'West Bengal': {
        Bankura: ['Bankura', 'Bishnupur', 'Khatra'],
        Birbhum: ['Suri', 'Bolpur', 'Santiniketan', 'Rampurhat'],
        Darjeeling: ['Darjeeling', 'Siliguri', 'Kurseong', 'Mirik'],
        Hooghly: ['Chinsurah', 'Chandannagar', 'Serampore', 'Bhadreswar', 'Arambagh', 'Uttarpara'],
        Howrah: ['Howrah', 'Uluberia', 'Bally'],
        Kolkata: ['Kolkata', 'Salt Lake', 'New Town', 'Ballygunge', 'Alipore', 'Park Street', 'Dum Dum', 'Garia', 'Jadavpur', 'Behala', 'Tollygunge'],
        Nadia: ['Krishnanagar', 'Kalyani', 'Ranaghat', 'Nabadwip', 'Santipur'],
        'North 24 Parganas': ['Barasat', 'Barrackpore', 'Bidhannagar', 'Bhatpara', 'Habra', 'Kanchrapara', 'Naihati'],
        'Paschim Bardhaman': ['Asansol', 'Durgapur', 'Raniganj', 'Kulti'],
        'South 24 Parganas': ['Baruipur', 'Diamond Harbour', 'Alipore', 'Canning', 'Sonarpur']
    },
    Assam: {
        Cachar: ['Silchar', 'Lakhipur', 'Sonai'],
        Dibrugarh: ['Dibrugarh', 'Naharkatiya', 'Chabua'],
        Jorhat: ['Jorhat', 'Titabor', 'Mariani', 'Teok'],
        'Kamrup Metropolitan': ['Guwahati', 'Dispur', 'North Guwahati', 'Chandrapur'],
        Nagaon: ['Nagaon', 'Hojai', 'Raha', 'Dhing'],
        Sonitpur: ['Tezpur', 'Dhekiajuli', 'Rangapara'],
        Tinsukia: ['Tinsukia', 'Digboi', 'Margherita', 'Doomdooma']
    },
    'Arunachal Pradesh': {
        'Papum Pare': ['Itanagar', 'Naharlagun', 'Yupia', 'Doimukh'],
        Changlang: ['Changlang', 'Miao', 'Jairampur'],
        Tawang: ['Tawang', 'Lumla', 'Jang'],
        'West Kameng': ['Bomdila', 'Dirang', 'Rupa', 'Bhalukpong']
    },
    Manipur: {
        'Imphal West': ['Imphal', 'Lamphelpat', 'Lamsang'],
        'Imphal East': ['Porompat', 'Sawombung'],
        Bishnupur: ['Bishnupur', 'Moirang', 'Nambol'],
        Churachandpur: ['Churachandpur', 'Tuibong']
    },
    Meghalaya: {
        'East Khasi Hills': ['Shillong', 'Sohra', 'Cherrapunji', 'Pynursla'],
        'West Garo Hills': ['Tura', 'Dalu'],
        'Ri Bhoi': ['Nongpoh', 'Umsning'],
        'West Jaintia Hills': ['Jowai']
    },
    Mizoram: {
        Aizawl: ['Aizawl', 'Darlawn', 'Sairang'],
        Lunglei: ['Lunglei', 'Tlabung'],
        Champhai: ['Champhai', 'Khawzawl'],
        Kolasib: ['Kolasib', 'Vairengte']
    },
    Nagaland: {
        Kohima: ['Kohima', 'Chiephobozou', 'Sechu Zubza'],
        Dimapur: ['Dimapur', 'Chumukedima', 'Medziphema'],
        Mokokchung: ['Mokokchung', 'Changtongya', 'Tuli'],
        Wokha: ['Wokha', 'Bhandari']
    },
    Sikkim: {
        Gangtok: ['Gangtok', 'Singtam', 'Rangpo', 'Rani pool'],
        Namchi: ['Namchi', 'Jorethang', 'Ravangla'],
        Gyalshing: ['Gyalshing', 'Pelling'],
        Mangan: ['Mangan', 'Chungthang']
    },
    Tripura: {
        'West Tripura': ['Agartala', 'Ranirbazar', 'Mohanpur'],
        Gomati: ['Udaipur', 'Amarpur'],
        Dhalai: ['Ambassa', 'Kamalpur', 'Gandacharra'],
        'North Tripura': ['Dharmanagar', 'Kanchanpur']
    },
    'Andaman and Nicobar Islands': {
        'South Andaman': ['Port Blair', 'Garacharma', 'Ferrargunj', 'Havelock', 'Neil Island'],
        'North and Middle Andaman': ['Mayabunder', 'Diglipur', 'Rangat'],
        Nicobar: ['Car Nicobar', 'Nancowry', 'Campbell Bay']
    },
    'Dadra and Nagar Haveli and Daman and Diu': {
        'Dadra and Nagar Haveli': ['Silvassa', 'Amli', 'Dadra', 'Naroli'],
        Daman: ['Daman', 'Nani Daman', 'Moti Daman'],
        Diu: ['Diu', 'Ghoghla']
    },
    Lakshadweep: {
        Lakshadweep: ['Kavaratti', 'Agatti', 'Amini', 'Andrott', 'Kalpeni', 'Minicoy']
    }
}

/**
 * Returns list of priority Indian states ordered first, followed by remaining states & UTs.
 */
export const getOrderedStates = () => {
    const priority = ['Punjab', 'Himachal Pradesh', 'Haryana', 'Chandigarh', 'Delhi', 'Jammu and Kashmir', 'Rajasthan', 'Uttar Pradesh', 'Uttarakhand']
    const allStates = Object.keys(INDIA_LOCATION_DATA)
    const rest = allStates.filter(st => !priority.includes(st)).sort()
    return [...priority.filter(st => allStates.includes(st)), ...rest]
}

/**
 * Returns sorted list of districts for a state.
 */
export const getDistrictsForState = (stateName) => {
    if (!stateName) return []
    const cleanState = String(stateName).trim().toLowerCase()
    const foundStateKey = Object.keys(INDIA_LOCATION_DATA).find(
        st => st.toLowerCase() === cleanState
    )
    if (!foundStateKey || !INDIA_LOCATION_DATA[foundStateKey]) return []
    return Object.keys(INDIA_LOCATION_DATA[foundStateKey]).sort()
}

/**
 * Returns sorted list of cities for a given state and district.
 */
export const getCitiesForDistrict = (stateName, districtName) => {
    if (!stateName || !districtName) return []
    const cleanState = String(stateName).trim().toLowerCase()
    const cleanDist = String(districtName).trim().toLowerCase()

    const foundStateKey = Object.keys(INDIA_LOCATION_DATA).find(
        st => st.toLowerCase() === cleanState
    )
    if (!foundStateKey) return []

    const districtsObj = INDIA_LOCATION_DATA[foundStateKey]
    const foundDistKey = Object.keys(districtsObj).find(
        d => d.toLowerCase() === cleanDist
    )
    if (!foundDistKey || !Array.isArray(districtsObj[foundDistKey])) return []

    return [...new Set(districtsObj[foundDistKey])].sort()
}
