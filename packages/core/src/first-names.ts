import type { Gender } from './types.js';
import { normalizeToken } from './normalize.js';

/** Strip combining diacritical marks for fallback matching (e.g. "Tomas" -> "tomas"). */
export function stripDiacritics(input: string): string {
  return input
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/ł/g, 'l')
    .replace(/Ł/g, 'l')
    .replace(/ß/g, 'ss')
    .normalize('NFC');
}

const MALE_NAMES: readonly string[] = [
  // Czech & Slovak male names (including common diminutives ending in -a)
  'adam', 'alan', 'albert', 'aleš', 'alexandr', 'alexander', 'alois', 'ambrož', 'antonín', 'anton',
  'arnošt', 'artur', 'augustýn', 'bartoloměj', 'bedřich', 'benedikt', 'benjamin', 'benjamín',
  'bernard', 'blahoslav', 'blažen', 'bohdán', 'bohdan', 'bohumil', 'bohumír', 'bohuslav',
  'boleslav', 'bonifác', 'borek', 'boris', 'bořek', 'bořivoj', 'branislav', 'bruno', 'břetislav',
  'ctibor', 'ctirad', 'cyril', 'čestmír', 'dalibor', 'dalimil', 'damián', 'damian', 'dan',
  'daniel', 'david', 'dávid', 'denis', 'dobromil', 'dobroslav', 'dominik', 'drahomír', 'drahoslav',
  'dušan', 'eduard', 'edvard', 'emanuel', 'emil', 'erik', 'evžen', 'felix', 'ferdinand', 'filip',
  'františek', 'franta', 'gabriel', 'gustav', 'hanuš', 'havel', 'heřman', 'honza', 'hubert',
  'hugo', 'hynek', 'ignác', 'igor', 'ilja', 'ivan', 'ivo', 'ivon', 'jáchym', 'jakub', 'jan',
  'ján', 'jarda', 'jarmil', 'jaromír', 'jaroslav', 'jindřich', 'jirka', 'jiří', 'jonáš', 'josef',
  'jozef', 'jožka', 'julius', 'július', 'juraj', 'kamil', 'karel', 'karol', 'kašpar', 'kazimír',
  'kliment', 'konrád', 'konstantin', 'kristián', 'kristian', 'kryštof', 'kuba', 'květoslav',
  'kvido', 'láďa', 'ladislav', 'leopold', 'leo', 'leoš', 'libor', 'lubomír', 'lubor', 'luboš',
  'luděk', 'ludvík', 'lukáš', 'lumír', 'marcel', 'marek', 'marián', 'marian', 'martin', 'matěj',
  'matej', 'matouš', 'matúš', 'max', 'maxim', 'maxmilián', 'metoděj', 'michal', 'mikuláš',
  'milan', 'miloň', 'miloslav', 'miloš', 'míra', 'mirek', 'miroslav', 'mojmir', 'mojmír',
  'norbert', 'oldřich', 'oleg', 'oliver', 'ondra', 'ondřej', 'ondrej', 'oskar', 'osvald',
  'otakar', 'oto', 'otokar', 'otto', 'pavel', 'pavol', 'pepa', 'petr', 'peter', 'péťa', 'pravoslav',
  'prokop', 'přemysl', 'radek', 'radim', 'radomil', 'radomír', 'radoslav', 'radovan', 'rastislav',
  'richard', 'robert', 'róbert', 'roland', 'roman', 'rostislav', 'rudolf', 'řehoř', 'samuel',
  'sebastian', 'sebastián', 'sergej', 'silvestr', 'slavomír', 'sláva', 'sobeslav', 'soběslav',
  'standa', 'stanislav', 'svatopluk', 'svatoslav', 'šimon', 'štefan', 'štěpán', 'tadeáš',
  'teodor', 'theodor', 'tibor', 'timotej', 'tobiáš', 'tomáš', 'tonda', 'václav', 'valdemar',
  'valentin', 'valentýn', 'vavřinec', 'vendelín', 'viktor', 'vilém', 'viliam', 'vincenc', 'vít',
  'vítek', 'vítězslav', 'vladan', 'vladimír', 'vladislav', 'vlastimil', 'vlastislav', 'vojta',
  'vojtěch', 'vratislav', 'zbyněk', 'zbyšek', 'zdeněk', 'zdenko', 'zdirad', 'zdislav', 'zikmund',

  // Ukrainian & East Slavic male names (incl. -a / -o endings)
  'mykola', 'nikolaj', 'nikolay', 'oleksandr', 'volodymyr', 'vladimir', 'dmytro', 'dmitry', 'dmitrij',
  'serhiy', 'serhii', 'sergey', 'andriy', 'andrii', 'andrej', 'andrey', 'petro', 'vasyl', 'vasil',
  'vasiliy', 'vasily', 'maksym', 'taras', 'oleh', 'ihor', 'vitaliy', 'vitalii', 'vitalij', 'vitaly',
  'ruslan', 'yuriy', 'yurii', 'yury', 'jurij', 'pavlo', 'denys', 'artem', 'nazar', 'vladyslav',
  'illia', 'ilya', 'mykyta', 'nikita', 'kostyantyn', 'kostiantyn', 'yevhen', 'yevhenii', 'yevheniy',
  'jevgenij', 'evgeny', 'evgeniy', 'mykhailo', 'mykhaylo', 'mikhail', 'michail', 'oleksiy', 'oleksii',
  'alexey', 'aleksey', 'aleksei', 'anatoliy', 'anatolii', 'anatolij', 'anatoly', 'hennadiy', 'gennady',
  'gennadij', 'valeriy', 'valerii', 'valerij', 'valery', 'vyacheslav', 'viacheslav', 'yaroslav',
  'rostyslav', 'sviatoslav', 'svyatoslav', 'stepan', 'hryhoriy', 'grigory', 'grigorij', 'fedir',
  'fedor', 'fyodor', 'kyrylo', 'kirill', 'kiril', 'daniil', 'danylo', 'danila', 'timur', 'tymur',
  'vadym', 'vadim', 'borys', 'leonid', 'victor', 'arsen', 'arseniy', 'arsenii', 'gleb', 'hlib',
  'matvii', 'matvey', 'marko', 'ostap', 'lyubomyr', 'lubomyr', 'myroslav', 'zahar', 'zakhar',
  'savva', 'kuzma', 'foma', 'luka', 'grisha', 'misha', 'kolya', 'vanya', 'petya', 'dima', 'serezha',
  'vova', 'tolya', 'kostya', 'yura', 'zhora', 'slava', 'tima', 'senya', 'pasha', 'gosha', 'lyosha',

  // Polish male names
  'piotr', 'paweł', 'krzysztof', 'andrzej', 'tomasz', 'michał', 'marcin', 'łukasz', 'grzegorz',
  'wojciech', 'szymon', 'mateusz', 'dawid', 'maciej', 'rafał', 'jacek', 'mariusz', 'dariusz',
  'zbigniew', 'jerzy', 'tadeusz', 'ryszard', 'henryk', 'kazimierz', 'wiesław', 'mirosław',
  'jarosław', 'sławomir', 'przemysław', 'bartosz', 'bartłomiej', 'kacper', 'mikołaj', 'patryk',
  'wiktor', 'hubert', 'radek', 'wojtek', 'tomek', 'marek',

  // Hungarian male names (incl. -a endings)
  'attila', 'béla', 'csaba', 'géza', 'gyula', 'soma', 'lászló', 'istván', 'józsef', 'jános',
  'zoltán', 'sándor', 'gábor', 'ferenc', 'tamás', 'péter', 'zsolt', 'balázs', 'máté', 'bence',
  'levente', 'áron', 'márk', 'kristóf', 'imre', 'miklós', 'györgy', 'kálmán', 'endre', 'árpád',

  // English, German, French, Italian, Spanish & International male names (incl. -a endings)
  'aaron', 'abraham', 'adrian', 'adrián', 'ahmed', 'alain', 'alberto', 'alejandro', 'alessandro',
  'alexis', 'alfred', 'ali', 'allan', 'alvaro', 'amir', 'anders', 'andre', 'andré', 'andreas',
  'andrew', 'angelo', 'anthony', 'antoine', 'antonio', 'armin', 'arnold', 'arthur', 'austin',
  'axel', 'baptiste', 'barry', 'bastian', 'ben', 'benedict', 'benito', 'bernd', 'bernhard',
  'bill', 'billy', 'björn', 'bob', 'bobby', 'brad', 'bradley', 'brandon', 'brian', 'bruce',
  'bryan', 'caleb', 'calvin', 'cameron', 'carl', 'carlo', 'carlos', 'cedric', 'cesar', 'charles',
  'charlie', 'chris', 'christian', 'christoph', 'christophe', 'christopher', 'claudio', 'claus',
  'clemens', 'colin', 'connor', 'constantin', 'craig', 'cristian', 'cristiano', 'curtis', 'damien',
  'danilo', 'danny', 'dante', 'dario', 'darren', 'dave', 'davide', 'dean', 'dennis', 'derek',
  'detlef', 'diego', 'dieter', 'dietmar', 'dirk', 'domenico', 'donald', 'douglas', 'duncan',
  'dylan', 'edgar', 'edmond', 'edmund', 'eduardo', 'edward', 'edwin', 'elias', 'elijah', 'elliot',
  'emanuele', 'emilio', 'emmanuel', 'enrico', 'enrique', 'enzo', 'eric', 'erich', 'ernest', 'ernst',
  'esteban', 'ethan', 'etienne', 'eugene', 'eugen', 'evan', 'ezra', 'fabian', 'fabien', 'fabio',
  'fabrizio', 'farid', 'federico', 'felipe', 'fernando', 'filippo', 'finn', 'florian', 'florent',
  'francesco', 'francis', 'francisco', 'franck', 'franco', 'francois', 'françois', 'frank', 'franz',
  'fred', 'frederic', 'frédéric', 'frederick', 'frederik', 'friedrich', 'fritz', 'gael', 'garett',
  'garry', 'gary', 'gavin', 'gene', 'geoffrey', 'georg', 'george', 'georges', 'gerald', 'gerard',
  'gérard', 'gerd', 'gerhard', 'german', 'gernot', 'giacomo', 'gianluca', 'gianni', 'gilbert',
  'gilles', 'giorgio', 'giovanni', 'giuseppe', 'glenn', 'gordon', 'graham', 'grant', 'greg',
  'gregor', 'gregory', 'guido', 'guillaume', 'gunter', 'günter', 'günther', 'gustavo', 'guy',
  'hamza', 'hannes', 'hans', 'harald', 'harold', 'harry', 'hartmut', 'hassan', 'heiko', 'heinrich',
  'heinz', 'helmut', 'hendrik', 'henning', 'henri', 'henrik', 'henry', 'herbert', 'hermann',
  'holger', 'horst', 'howard', 'hugh', 'humberto', 'ian', 'ibrahim', 'ignacio', 'ingo', 'isa',
  'isaac', 'isaiah', 'ismael', 'ismail', 'ivan', 'jack', 'jacob', 'jacques', 'jaime', 'jake',
  'james', 'jamie', 'jared', 'jason', 'javier', 'jay', 'jean', 'jeff', 'jeffrey', 'jens', 'jeremiah',
  'jeremy', 'jérôme', 'jerome', 'jerry', 'jesse', 'jesus', 'jesús', 'jim', 'jimmy', 'joachim',
  'joao', 'joão', 'jochen', 'joe', 'joel', 'jörg', 'johan', 'johann', 'johannes', 'john', 'johnny',
  'jon', 'jonah', 'jonas', 'jonathan', 'jorge', 'jose', 'josé', 'josef', 'joseph', 'josh', 'joshua',
  'josip', 'juan', 'jules', 'julian', 'julien', 'julio', 'jürgen', 'justin', 'kai', 'karim', 'karl',
  'karsten', 'keith', 'ken', 'kenneth', 'kevin', 'khalid', 'kilian', 'klaus', 'knut', 'konrad',
  'kurt', 'kyle', 'lance', 'larry', 'lars', 'laurent', 'lawrence', 'leandro', 'lennard', 'lennart',
  'leo', 'leon', 'leonard', 'leonardo', 'liam', 'linus', 'lionel', 'logan', 'lorenz', 'lorenzo',
  'lothar', 'louis', 'luca', 'lucas', 'luciano', 'ludwig', 'luigi', 'luis', 'luís', 'lukas', 'luke',
  'lutz', 'magnus', 'mahmoud', 'maik', 'malcolm', 'malik', 'malte', 'manfred', 'manuel', 'marat',
  'marc', 'marcelo', 'marco', 'marcos', 'marcus', 'mario', 'marius', 'mark', 'marko', 'markus',
  'marlon', 'marshall', 'marten', 'martin', 'marvin', 'mason', 'massimiliano', 'massimo', 'mateo',
  'mathias', 'mathieu', 'matteo', 'matthew', 'matthias', 'matthieu', 'mattia', 'maurice', 'maurizio',
  'mauro', 'maxime', 'maximilian', 'mehdi', 'mehmet', 'meik', 'melvin', 'micah', 'michael', 'michele',
  'miguel', 'mike', 'milan', 'miles', 'milo', 'mirko', 'mitchell', 'mohamed', 'mohammad', 'mohammed',
  'moritz', 'moses', 'muhammad', 'murat', 'musa', 'mustafa', 'nabil', 'nadir', 'nathan', 'nathaniel',
  'neil', 'nelson', 'nicholas', 'nick', 'nico', 'nicolas', 'niels', 'nigel', 'niklas', 'niko', 'nikolaos',
  'nils', 'noah', 'noel', 'norman', 'olaf', 'ole', 'olivier', 'omar', 'oscar', 'osman', 'otmar',
  'owen', 'pablo', 'paolo', 'pascal', 'patrice', 'patricio', 'patrick', 'paul', 'paulo', 'pedro',
  'per', 'pete', 'phil', 'philip', 'philipp', 'philippe', 'phillip', 'piero', 'pierre', 'pietro',
  'quentin', 'rafael', 'rainer', 'ralf', 'ralph', 'ramiro', 'ramon', 'ramón', 'randy', 'raoul',
  'raphael', 'raphaël', 'rasmus', 'raul', 'raúl', 'ray', 'raymond', 'reinhard', 'reinhold', 'remi',
  'rémi', 'remy', 'rémy', 'renato', 'reza', 'ricardo', 'riccardo', 'rick', 'ricky', 'rob', 'robbie',
  'roberto', 'roderick', 'rodney', 'rodrigo', 'roger', 'rolf', 'romain', 'romano', 'romeo', 'ron',
  'ronald', 'ronny', 'rory', 'ross', 'roy', 'ruben', 'rubén', 'rüdiger', 'rupert', 'russell', 'ryan',
  'said', 'salvador', 'salvatore', 'sam', 'sami', 'samir', 'samuele', 'sander', 'sandro', 'santiago',
  'sascha', 'saul', 'scott', 'sean', 'sebastiano', 'sébastien', 'sergio', 'seth', 'shane', 'shaun',
  'shawn', 'siegfried', 'silvio', 'simon', 'sören', 'stefan', 'stefano', 'steffen', 'stephan',
  'stéphane', 'stephen', 'steve', 'steven', 'stewart', 'stuart', 'sven', 'sylvain', 'tariq', 'ted',
  'terence', 'terry', 'theo', 'théo', 'theodore', 'thibault', 'thierry', 'thomas', 'thorsten', 'til',
  'till', 'tim', 'timm', 'timo', 'timothy', 'tino', 'titus', 'tobias', 'todd', 'tom', 'tommaso',
  'tommy', 'toni', 'tony', 'torsten', 'travis', 'trevor', 'tristan', 'troy', 'tyler', 'udo', 'ulf',
  'ulrich', 'umberto', 'uwe', 'valentin', 'valerio', 'vicente', 'vincenzo', 'vincent', 'vito',
  'vittorio', 'volker', 'wade', 'waldemar', 'walter', 'warren', 'wayne', 'werner', 'wesley',
  'wilfried', 'wilhelm', 'will', 'willem', 'william', 'willi', 'willie', 'willy', 'wilson',
  'winfried', 'wolf', 'wolfgang', 'wolfram', 'xavier', 'yahya', 'yann', 'yannick', 'yassin',
  'youssef', 'yusuf', 'yves', 'zachary', 'zakaria', 'zoran',
];

const FEMALE_NAMES: readonly string[] = [
  // Czech & Slovak female names
  'adéla', 'adela', 'adriana', 'agáta', 'albína', 'alena', 'alexandra', 'alice', 'alžběta',
  'amálie', 'amália', 'anastázie', 'anděla', 'andrea', 'aneta', 'anežka', 'anna', 'antonie',
  'apolena', 'barbora', 'bára', 'beáta', 'beata', 'běla', 'berenika', 'berta', 'bibiana',
  'blahoslava', 'blažena', 'blanka', 'bohdana', 'bohumila', 'bohuslava', 'božena', 'brigita',
  'cecilie', 'dagmar', 'dalibora', 'dana', 'daniela', 'danuše', 'darina', 'darja', 'denisa',
  'diana', 'dita', 'dobromila', 'dobroslava', 'dominika', 'dorota', 'doubravka', 'drahomíra',
  'drahoslava', 'edita', 'elena', 'eleonora', 'eliška', 'elvíra', 'ema', 'emílie', 'emma',
  'erika', 'ester', 'eva', 'evelína', 'evženie', 'františka', 'gabriela', 'gita', 'gizela',
  'hana', 'hedvika', 'helena', 'hermína', 'idka', 'ida', 'ilona', 'ingrid', 'irena', 'irma',
  'iva', 'ivana', 'iveta', 'ivona', 'izabela', 'jana', 'jarmila', 'jaromíra', 'jaroslava',
  'jindřiška', 'jiřina', 'jitka', 'johana', 'jolana', 'judita', 'julie', 'júlia', 'justýna',
  'kamila', 'karina', 'karla', 'karolína', 'kateřina', 'katarína', 'katka', 'klára', 'klaudie',
  'kristina', 'kristýna', 'květa', 'květoslava', 'lada', 'ladislava', 'lara', 'laura', 'lea',
  'lenka', 'leona', 'leontýna', 'liběna', 'libuše', 'liliana', 'linda', 'lívia', 'lucie', 'lucia',
  'ludmila', 'lída', 'lydie', 'magda', 'magdalena', 'magdaléna', 'mahulena', 'marcela', 'margita',
  'mariana', 'marie', 'mária', 'marika', 'marina', 'markéta', 'marta', 'martina', 'matilda',
  'meda', 'melanie', 'michaela', 'milada', 'milena', 'miloslava', 'miluše', 'miriam', 'mirka',
  'miroslava', 'monika', 'naděžda', 'naďa', 'natálie', 'natália', 'nela', 'nelly', 'nikol',
  'nikolet', 'nikoleta', 'nina', 'nora', 'olga', 'oľga', 'olivie', 'otýlie', 'patricie',
  'pavla', 'pavlína', 'petra', 'petronila', 'radana', 'radka', 'radmila', 'regina', 'renata',
  'renáta', 'romana', 'rozálie', 'růžena', 'sabina', 'sandra', 'sára', 'sarah', 'silvie',
  'silvia', 'simona', 'slávka', 'slavěna', 'sofie', 'soňa', 'stanislava', 'stela', 'stella',
  'svatava', 'světlana', 'šárka', 'šarlota', 'štěpánka', 'tamara', 'taťána', 'tatiana', 'tereza',
  'terézia', 'týna', 'uršula', 'václava', 'valerie', 'valérie', 'vanda', 'vendula', 'vendulka',
  'věra', 'veronika', 'věroslava', 'viktorie', 'viktória', 'vilma', 'viola', 'vladěna',
  'vladimíra', 'vladislava', 'vlasta', 'vlastimila', 'zdeňka', 'zdenka', 'zdislava', 'zita',
  'zlata', 'zlatuše', 'zoe', 'zora', 'zuzana', 'žaneta', 'žofie',

  // Ukrainian & East Slavic female names
  'olena', 'tetyana', 'tetiana', 'nataliya', 'nataliia', 'natalia', 'natalya', 'iryna', 'irina',
  'svitlana', 'svetlana', 'oksana', 'yuliya', 'yuliia', 'yulia', 'julia', 'kateryna', 'ekaterina',
  'mariya', 'mariia', 'maria', 'hanna', 'olha', 'lyudmyla', 'liudmyla', 'halyna', 'galina',
  'valentyna', 'valentina', 'nadiya', 'nadiia', 'nadezhda', 'larysa', 'larisa', 'inna', 'alla',
  'alina', 'anastasiya', 'anastasiia', 'anastasia', 'daryna', 'dariya', 'daria', 'darya',
  'viktoriya', 'viktoriia', 'victoria', 'khrystyna', 'sofiya', 'sofiia', 'sofia', 'polina',
  'valeriya', 'valeriia', 'valeria', 'yevheniya', 'yevheniia', 'evgenia', 'evgeniya', 'maryna',
  'lesya', 'lesia', 'lidiya', 'lidiia', 'lidia', 'zoya', 'lyubov', 'liubov', 'raisa', 'solomiya',
  'solomiia', 'yaroslava', 'myroslava', 'uliana', 'ulyana', 'milana', 'yeva', 'angelina',
  'oleksandra', 'kseniya', 'kseniia', 'ksenia', 'margarita', 'marharyta', 'yelyzaveta',
  'elizaveta', 'snezhana', 'snizhana', 'veronica', 'vika', 'tanya', 'olya', 'lena', 'katya',
  'nastya', 'dasha', 'masha', 'sasha', 'sveta', 'ira', 'yulya', 'anya', 'luda', 'galya', 'nadya',

  // Polish, Hungarian & International female names
  'agnieszka', 'katarzyna', 'małgorzata', 'joanna', 'ewa', 'justyna', 'paulina', 'izabela',
  'weronika', 'kinga', 'maja', 'oliwia', 'julia', 'amelia', 'zofia', 'szilvia', 'katalin',
  'erzsébet', 'judit', 'ágnes', 'zsuzsanna', 'eszter', 'anita', 'dóra', 'réka', 'enikő',
  'abigail', 'adeline', 'adrienne', 'alessia', 'alexa', 'allison', 'amanda', 'amber', 'amy',
  'ana', 'angela', 'angelica', 'anika', 'anjali', 'anja', 'ann', 'annabelle', 'anne', 'annette',
  'annie', 'antonia', 'ariana', 'arianna', 'ashley', 'astrid', 'audrey', 'aurora', 'autumn',
  'ava', 'beatrice', 'bella', 'bernadette', 'beth', 'betty', 'bianca', 'birgit', 'brenda',
  'brianna', 'bridget', 'brittany', 'britta', 'brooke', 'caitlin', 'carina', 'carla', 'carmen',
  'carol', 'carolina', 'caroline', 'carolyn', 'carrie', 'catherine', 'cathy', 'celine', 'céline',
  'charlotte', 'chelsea', 'cheryl', 'chiara', 'chloe', 'chloé', 'christa', 'christiane',
  'christina', 'christine', 'cindy', 'claire', 'clara', 'claudia', 'colleen', 'constance',
  'cora', 'corinna', 'cornelia', 'courtney', 'cristina', 'crystal', 'cynthia', 'daisy', 'danielle',
  'daphne', 'dawn', 'deborah', 'debra', 'delilah', 'denise', 'desiree', 'diane', 'donna', 'doris',
  'dorothea', 'edith', 'eileen', 'elaine', 'eleanor', 'eliane', 'elisa', 'elisabeth', 'elise',
  'eliza', 'elizabeth', 'ella', 'ellen', 'ellie', 'eloise', 'elsa', 'emilia', 'emilie', 'emily',
  'erin', 'esther', 'evelyn', 'fabienne', 'faith', 'fanny', 'fatima', 'federica', 'felicia',
  'fiona', 'florence', 'frances', 'francesca', 'franziska', 'frauke', 'freja', 'frieda',
  'gabriella', 'gabrielle', 'gemma', 'genevieve', 'georgia', 'georgina', 'geraldine', 'gertrud',
  'gianna', 'gillian', 'gina', 'giorgia', 'giulia', 'gloria', 'grace', 'greta', 'gretchen',
  'gudrun', 'gwendolyn', 'hailey', 'haley', 'hannah', 'harper', 'hazel', 'heather', 'heidi',
  'heike', 'helen', 'helga', 'henriette', 'hilary', 'hilda', 'holly', 'hope', 'ines', 'inés',
  'ingeborg', 'iris', 'isabel', 'isabell', 'isabella', 'isabelle', 'isla', 'ivy', 'jacqueline',
  'jade', 'jane', 'janet', 'janice', 'janina', 'janine', 'jasmin', 'jasmine', 'jeanette',
  'jeanne', 'jennifer', 'jenny', 'jessica', 'jill', 'joan', 'jocelyn', 'jodi', 'johanna',
  'josefine', 'josephine', 'joy', 'joyce', 'juana', 'judith', 'judy', 'juliana', 'juliane',
  'julianna', 'juliette', 'june', 'karen', 'karin', 'karine', 'kate', 'katelyn', 'katherine',
  'kathleen', 'kathrin', 'kathryn', 'kathy', 'katie', 'katja', 'katrin', 'kayla', 'kaylee',
  'keira', 'kelsey', 'kendra', 'kerstin', 'kirsten', 'kristen', 'kristin', 'kylie', 'laetitia',
  'lauren', 'laurie', 'layla', 'leah', 'leila', 'leyla', 'lillian', 'lilly', 'lily', 'lisa',
  'lisette', 'lola', 'lorena', 'lori', 'lorraine', 'louisa', 'louise', 'lucia', 'lucía',
  'lucille', 'lucy', 'luisa', 'luise', 'luna', 'lydia', 'lynn', 'madeleine', 'madeline',
  'madelyn', 'madison', 'maeve', 'maggie', 'manon', 'manuela', 'mareike', 'margaret', 'margaux',
  'margot', 'marianne', 'marie-claire', 'marilyn', 'marion', 'marissa', 'marlene', 'martha',
  'mary', 'mathilde', 'maureen', 'maya', 'megan', 'meghan', 'meike', 'melanie', 'melina',
  'melinda', 'melissa', 'mercedes', 'meredith', 'mia', 'michaela', 'michele', 'michelle',
  'miranda', 'mireille', 'mirjam', 'molly', 'monica', 'monique', 'nadia', 'nadine', 'nadja',
  'nancy', 'naomi', 'natalie', 'natascha', 'natasha', 'nathalie', 'nicole', 'nicolle', 'nina',
  'noemi', 'noémie', 'norma', 'océane', 'odette', 'olivia', 'ophelie', 'paige', 'pamela',
  'paola', 'patricia', 'paula', 'paulette', 'pauline', 'peggy', 'penelope', 'philippine',
  'phoebe', 'phyllis', 'pia', 'piper', 'priscilla', 'rachel', 'rachelle', 'ramona', 'raquel',
  'rebecca', 'rebekka', 'regine', 'renate', 'renee', 'renée', 'rhonda', 'ricarda', 'rita',
  'roberta', 'romina', 'romy', 'rosa', 'rosalie', 'rose', 'rosemary', 'rosita', 'roxanne',
  'ruby', 'ruth', 'sabine', 'sabrina', 'sadie', 'sally', 'salome', 'samantha', 'sara', 'saskia',
  'savannah', 'scarlett', 'selina', 'selma', 'serena', 'shannon', 'sharon', 'sheila', 'shelby',
  'sherry', 'shirley', 'sibylle', 'sienna', 'sigrid', 'silke', 'silvana', 'silvia', 'simone',
  'sina', 'sofía', 'sonia', 'sonja', 'sophia', 'sophie', 'stacey', 'stacy', 'stefanie',
  'stephanie', 'stéphanie', 'summer', 'susan', 'susann', 'susanna', 'susanne', 'suzanne',
  'svenja', 'sylvia', 'sylvie', 'tabitha', 'talia', 'tamar', 'tammy', 'tanja', 'tanya', 'tara',
  'tatjana', 'teresa', 'tessa', 'theresa', 'therese', 'thérèse', 'tiffany', 'tina', 'tracy',
  'tricia', 'ulrike', 'ursula', 'ute', 'valerie', 'valérie', 'vanessa', 'vera', 'verena',
  'veronique', 'véronique', 'vicky', 'virginia', 'virginie', 'vivian', 'viviane', 'vivien',
  'vivienne', 'waltraud', 'wanda', 'wendy', 'whitney', 'wiebke', 'willow', 'yasmin', 'yolanda',
  'yvette', 'yvonne', 'zara', 'zoey',
];

const UNISEX_NAMES: readonly string[] = [
  'alex', 'saša', 'sasha', 'michel', 'kim', 'robin', 'rené', 'rene', 'nikola', 'míša', 'misa',
  'zdena', 'jordan', 'taylor', 'casey', 'morgan', 'riley', 'quinn', 'avery', 'skylar', 'emery',
  'camille', 'dominique', 'claude', 'nicola', 'simone', 'sam', 'charlie', 'jamie', 'jessie',
  'jules', 'pat', 'chris', 'kris', 'lee', 'noel', 'ariel', 'sacha', 'andrea',
];

function buildFirstNameIndex(): { exact: Map<string, Gender>; folded: Map<string, Gender> } {
  const exact = new Map<string, Gender>();
  const folded = new Map<string, Gender>();

  const put = (raw: string, g: Gender) => {
    const norm = normalizeToken(raw);
    const fold = stripDiacritics(norm);
    const prev = exact.get(norm);
    if (!prev) {
      exact.set(norm, g);
    } else if (prev !== g) {
      exact.set(norm, 'fm');
    }

    const prevFold = folded.get(fold);
    if (!prevFold) {
      folded.set(fold, g);
    } else if (prevFold !== g) {
      folded.set(fold, 'fm');
    }
  };

  for (const n of MALE_NAMES) put(n, 'm');
  for (const n of FEMALE_NAMES) put(n, 'f');
  for (const n of UNISEX_NAMES) {
    const norm = normalizeToken(n);
    const fold = stripDiacritics(norm);
    // In Czech context, Andrea is unambiguously female unless overridden by gender param
    if (norm === 'andrea') {
      exact.set(norm, 'f');
      folded.set(fold, 'f');
    } else {
      exact.set(norm, 'fm');
      folded.set(fold, 'fm');
    }
  }

  return { exact, folded };
}

const INDEX = buildFirstNameIndex();

/**
 * Look up gender for a first name (exact normalized match first, then diacritic-stripped fallback).
 */
export function lookupFirstNameGender(
  token: string,
  customKnown?: ReadonlyMap<string, Gender>,
): Gender | undefined {
  const norm = normalizeToken(token);
  if (customKnown?.has(norm)) return customKnown.get(norm);
  if (INDEX.exact.has(norm)) return INDEX.exact.get(norm);

  const folded = stripDiacritics(norm);
  if (customKnown?.has(folded)) return customKnown.get(folded);
  return INDEX.folded.get(folded);
}
