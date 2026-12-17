// WAEC-style theory (Paper 2) questions for Exam prep, written by StudyPack on
// common syllabus topics. They aren't real past questions. Each has the marks,
// a model answer and the points an examiner would look for, so Neo can mark a
// student's written answer (server/marking.js) or the student can mark
// themselves. Add new questions at the end of a subject: ids are positions.
export const WAEC_THEORY = {
  mathematics: [
    {
      topic: 'Simultaneous equations',
      question: 'Solve the simultaneous equations 2x + 3y = 12 and 5x − 2y = 11.',
      marks: 6,
      modelAnswer:
        'Multiply the first equation by 2: 4x + 6y = 24.\nMultiply the second equation by 3: 15x − 6y = 33.\n\nAdd the two: 19x = 57, so x = 3.\n\nPut x = 3 into 2x + 3y = 12: 6 + 3y = 12, so 3y = 6 and y = 2.\n\nCheck in the second equation: 5(3) − 2(2) = 15 − 4 = 11. ✓\n\nx = 3, y = 2.',
      markingPoints: ['Makes the coefficients of one variable equal (or substitutes) correctly', 'Eliminates a variable to get 19x = 57', 'x = 3', 'Substitutes back correctly', 'y = 2'],
    },
    {
      topic: 'Quadratic equations',
      question: 'Solve the equation 2x² − 5x − 3 = 0.',
      marks: 5,
      modelAnswer:
        'Find two numbers whose product is 2 × (−3) = −6 and whose sum is −5: −6 and +1.\n\n2x² − 6x + x − 3 = 0\n2x(x − 3) + 1(x − 3) = 0\n(2x + 1)(x − 3) = 0\n\nSo 2x + 1 = 0 or x − 3 = 0.\nx = −½ or x = 3.',
      markingPoints: ['Correct factorisation (2x + 1)(x − 3), or correct use of the formula', 'Sets each factor equal to zero', 'x = 3', 'x = −½'],
    },
    {
      topic: 'Compound interest',
      question: '₦50,000 is invested at 8% compound interest per annum. Calculate the amount after 2 years and the interest earned.',
      marks: 6,
      modelAnswer:
        'A = P(1 + r/100)ⁿ\nA = 50,000 × (1.08)²\n(1.08)² = 1.1664\nA = 50,000 × 1.1664 = ₦58,320\n\nInterest = 58,320 − 50,000 = ₦8,320.',
      markingPoints: ['Uses A = P(1 + r/100)ⁿ or works year by year', '(1.08)² = 1.1664, or ₦54,000 after the first year', 'Amount = ₦58,320', 'Interest = ₦8,320'],
    },
    {
      topic: 'Mensuration: circles',
      question: 'A sector of a circle of radius 14 cm has an angle of 90° at the centre. Taking π = 22/7, calculate (a) the length of its arc and (b) its area.',
      marks: 6,
      modelAnswer:
        '(a) Arc length = (θ/360) × 2πr = (90/360) × 2 × (22/7) × 14 = ¼ × 88 = 22 cm.\n\n(b) Area = (θ/360) × πr² = (90/360) × (22/7) × 14 × 14 = ¼ × 616 = 154 cm².',
      markingPoints: ['Arc length formula (θ/360) × 2πr', 'Arc length = 22 cm', 'Area formula (θ/360) × πr²', 'Area = 154 cm²'],
    },
  ],
  physics: [
    {
      topic: 'Motion',
      question: 'A car starts from rest and accelerates uniformly to 20 m/s in 5 s. Calculate (a) its acceleration and (b) the distance it covers in that time.',
      marks: 6,
      modelAnswer:
        '(a) a = (v − u)/t = (20 − 0)/5 = 4 m/s².\n\n(b) s = ut + ½at² = 0 + ½ × 4 × 5² = 50 m.\n(Or: average velocity = (0 + 20)/2 = 10 m/s, and 10 × 5 = 50 m.)',
      markingPoints: ['a = (v − u)/t', 'a = 4 m/s² with the unit', 'Uses s = ut + ½at² or average velocity × time', 's = 50 m with the unit'],
    },
    {
      topic: 'Current electricity',
      question: 'State Ohm’s law. Resistors of 2 Ω and 3 Ω are connected in series to a 10 V battery of negligible internal resistance. Calculate the current in the circuit and the potential difference across the 3 Ω resistor.',
      marks: 7,
      modelAnswer:
        'Ohm’s law: the current through a metallic conductor is directly proportional to the potential difference across it, provided the temperature and other physical conditions stay constant.\n\nTotal resistance in series: R = 2 + 3 = 5 Ω.\nCurrent: I = V/R = 10/5 = 2 A.\n\nP.d. across the 3 Ω resistor: V = IR = 2 × 3 = 6 V.',
      markingPoints: ['Current is proportional to potential difference', 'Condition: constant temperature (physical conditions)', 'Total resistance = 5 Ω', 'Current = 2 A', 'P.d. across 3 Ω = 6 V'],
    },
    {
      topic: 'Heat',
      question: 'Explain why a metal spoon feels colder to the touch than a wooden spoon, although both are at the same room temperature.',
      marks: 5,
      modelAnswer:
        'Both spoons are at the same temperature, which is lower than the temperature of the hand.\n\nMetal is a good conductor of heat, so it conducts heat away from the hand quickly. Wood is a poor conductor (an insulator), so heat leaves the hand slowly.\n\nThe feeling of coldness depends on how fast heat leaves the skin, so the metal spoon feels colder.',
      markingPoints: ['Both are at the same temperature, below body temperature', 'Metal is a good conductor of heat', 'Metal takes heat from the hand quickly', 'Wood is a poor conductor, so heat leaves slowly', 'Feeling cold depends on the rate of heat loss from the skin'],
    },
    {
      topic: 'Heat capacity',
      question: 'Define specific heat capacity. Calculate the heat needed to raise the temperature of 2 kg of water from 25 °C to 75 °C. (Specific heat capacity of water = 4200 J kg⁻¹ K⁻¹.)',
      marks: 6,
      modelAnswer:
        'Specific heat capacity is the quantity of heat needed to raise the temperature of 1 kg of a substance by 1 K (1 °C).\n\nQ = mcΔθ\nΔθ = 75 − 25 = 50 K\nQ = 2 × 4200 × 50 = 420,000 J (420 kJ).',
      markingPoints: ['Definition: heat to raise 1 kg by 1 K', 'Q = mcΔθ', 'Temperature change = 50 K', 'Q = 420,000 J (420 kJ)'],
    },
  ],
  chemistry: [
    {
      topic: 'Chemical bonding',
      question: 'Explain why sodium chloride does not conduct electricity when solid but conducts when molten.',
      marks: 5,
      modelAnswer:
        'Sodium chloride is an ionic compound made of sodium ions (Na⁺) and chloride ions (Cl⁻).\n\nIn the solid, the ions are held in fixed positions in a crystal lattice by strong electrostatic forces, so they cannot move and there is nothing to carry the current.\n\nWhen molten, the lattice breaks down and the ions are free to move. The moving ions carry charge, so the molten salt conducts.',
      markingPoints: ['Sodium chloride is ionic: Na⁺ and Cl⁻ ions', 'In the solid, ions are fixed in a lattice', 'When molten, ions are free to move', 'Mobile ions carry the charge (current)'],
    },
    {
      topic: 'Mole concept',
      question: '10 g of calcium trioxocarbonate(IV), CaCO₃, is heated until it decomposes completely. Calculate the number of moles of CaCO₃ used and the volume of carbon(IV) oxide produced at s.t.p. (Ca = 40, C = 12, O = 16; molar volume at s.t.p. = 22.4 dm³.)',
      marks: 7,
      modelAnswer:
        'Molar mass of CaCO₃ = 40 + 12 + (3 × 16) = 100 g mol⁻¹.\nMoles = 10/100 = 0.1 mol.\n\nCaCO₃ → CaO + CO₂\n1 mol of CaCO₃ gives 1 mol of CO₂, so 0.1 mol of CO₂ is formed.\n\nVolume = 0.1 × 22.4 = 2.24 dm³.',
      markingPoints: ['Molar mass of CaCO₃ = 100 g mol⁻¹', 'Moles of CaCO₃ = 0.1 mol', 'Balanced equation CaCO₃ → CaO + CO₂', 'Mole ratio 1 : 1', 'Volume of CO₂ = 2.24 dm³'],
    },
    {
      topic: 'Metals and non-metals',
      question: 'State four differences between metals and non-metals.',
      marks: 8,
      modelAnswer:
        '1. Metals are good conductors of heat and electricity; non-metals are poor conductors (graphite is an exception).\n2. Metals are malleable and ductile; solid non-metals are brittle.\n3. Metals form positive ions by losing electrons; non-metals form negative ions by gaining electrons.\n4. Metal oxides are basic; non-metal oxides are acidic or neutral.\n\n(Also accepted: metals are lustrous and usually have high melting points; metals are usually solids at room temperature.)',
      markingPoints: ['Conductivity: metals good, non-metals poor', 'Malleable and ductile versus brittle', 'Ions: metals lose electrons (positive), non-metals gain (negative)', 'Oxides: metal oxides basic, non-metal oxides acidic'],
    },
    {
      topic: 'Rates of reaction',
      question: 'Define rate of reaction. State three factors that affect it, and use the collision theory to explain the effect of raising the temperature.',
      marks: 7,
      modelAnswer:
        'Rate of reaction is the change in the concentration (or amount) of a reactant or product per unit time.\n\nFactors: temperature, concentration (or pressure, for gases), surface area of solid reactants, and the presence of a catalyst.\n\nRaising the temperature gives the particles more kinetic energy, so they move faster and collide more often. More of the collisions also have energy equal to or greater than the activation energy, so more collisions are effective and the reaction is faster.',
      markingPoints: ['Definition: change in concentration or amount per unit time', 'Three correct factors (temperature, concentration or pressure, surface area, catalyst)', 'Particles move faster and collide more often', 'More collisions have at least the activation energy'],
    },
  ],
  biology: [
    {
      topic: 'The cell',
      question: 'State four differences between a plant cell and an animal cell.',
      marks: 8,
      modelAnswer:
        '1. A plant cell has a cellulose cell wall; an animal cell has only a cell membrane.\n2. A plant cell has a large permanent central vacuole; an animal cell has small, temporary vacuoles or none.\n3. A plant cell has chloroplasts; an animal cell has none.\n4. A plant cell stores food as starch; an animal cell stores it as glycogen.\n\n(Also accepted: animal cells have centrioles; plant cells have a regular shape, animal cells an irregular one.)',
      markingPoints: ['Cell wall in plant cells only', 'Large permanent vacuole in plant cells', 'Chloroplasts in plant cells only', 'Food stored as starch (plant) versus glycogen (animal), or centrioles, or shape'],
    },
    {
      topic: 'Photosynthesis',
      question: 'What is photosynthesis? Give the overall equation for it and state three conditions it needs.',
      marks: 7,
      modelAnswer:
        'Photosynthesis is the process by which green plants make glucose from carbon(IV) oxide and water, using light energy absorbed by chlorophyll, and release oxygen.\n\n6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂ (in the presence of light and chlorophyll)\n\nConditions: light, chlorophyll, carbon(IV) oxide, water and a suitable temperature.',
      markingPoints: ['Green plants make food (glucose) from CO₂ and water', 'Light energy absorbed by chlorophyll', 'Correct balanced equation', 'Oxygen is released', 'Three correct conditions'],
    },
    {
      topic: 'Disease and health',
      question: 'Name the organism that causes malaria and its vector, and describe three ways of preventing the disease.',
      marks: 6,
      modelAnswer:
        'Malaria is caused by Plasmodium, a protozoan. It is carried (transmitted) by the female Anopheles mosquito.\n\nPrevention:\n- Sleep under insecticide-treated mosquito nets and put nets on windows and doors.\n- Drain stagnant water and clear bushes around the home so mosquitoes cannot breed.\n- Spray insecticides and use mosquito repellents.\n- Take antimalarial drugs (prophylaxis) where advised.',
      markingPoints: ['Cause: Plasmodium', 'Vector: female Anopheles mosquito', 'Prevention: treated nets or window nets', 'Prevention: drain stagnant water or clear bushes', 'Prevention: insecticides, repellents or antimalarial drugs'],
    },
    {
      topic: 'Transport in animals',
      question: 'Explain three functions of blood in the human body.',
      marks: 6,
      modelAnswer:
        '1. Transport: red blood cells carry oxygen (as oxyhaemoglobin) from the lungs to the tissues; plasma carries digested food, carbon(IV) oxide, hormones and urea.\n2. Defence: white blood cells engulf germs (phagocytosis) and make antibodies.\n3. Clotting: platelets help blood to clot at a wound, which stops bleeding and keeps germs out.\n\n(Also accepted: blood distributes heat and helps regulate body temperature.)',
      markingPoints: ['Transport of oxygen by red blood cells', 'Transport of food, wastes or hormones in plasma', 'Defence by white blood cells', 'Clotting by platelets'],
    },
  ],
  economics: [
    {
      topic: 'Demand',
      question: 'State the law of demand and explain three factors, other than price, that affect the demand for a commodity.',
      marks: 7,
      modelAnswer:
        'Law of demand: other things being equal, the higher the price of a commodity, the lower the quantity demanded, and the lower the price, the higher the quantity demanded.\n\nOther factors:\n- Income: when income rises, people can buy more of most goods.\n- Prices of related goods: if the price of a substitute rises, demand for this good rises; if the price of a complement rises, demand for this good falls.\n- Tastes and fashion: a good that becomes fashionable is demanded more.\n(Also: population, expectations of future prices, advertising.)',
      markingPoints: ['Inverse relationship between price and quantity demanded', '“Other things being equal” (ceteris paribus)', 'Factor: income', 'Factor: prices of related goods (substitutes or complements)', 'A third valid factor, explained'],
    },
    {
      topic: 'Public finance',
      question: 'Distinguish between direct and indirect taxes, giving one example of each, and state two advantages of direct taxes.',
      marks: 8,
      modelAnswer:
        'A direct tax is charged on the income or property of a person or company and is paid directly to the government by the person who bears it. Example: personal income tax (PAYE) or company income tax.\n\nAn indirect tax is charged on goods and services. It is paid to the government by the seller, who can pass the burden to consumers in higher prices. Example: Value Added Tax (VAT) or excise duty.\n\nAdvantages of direct taxes: they can be progressive, so the rich pay more (equity); the amount is certain to both the taxpayer and the government; they are cheap to collect.',
      markingPoints: ['Direct tax: on income or property, borne by the person who pays it', 'Example of a direct tax', 'Indirect tax: on goods and services, burden can be shifted', 'Example of an indirect tax', 'Two advantages of direct taxes'],
    },
    {
      topic: 'Inflation',
      question: 'Define inflation. Explain two causes and two effects of inflation.',
      marks: 8,
      modelAnswer:
        'Inflation is a persistent rise in the general price level, which reduces the value (purchasing power) of money.\n\nCauses:\n- Demand-pull: total demand is greater than the supply of goods, for example when money supply grows faster than output.\n- Cost-push: costs of production rise, for example fuel, wages or imported inputs after a fall in the exchange rate, and producers raise prices.\n\nEffects:\n- People on fixed incomes lose, as their money buys less.\n- Savers and lenders lose while borrowers gain, which discourages saving.\n(Also: exports become less competitive.)',
      markingPoints: ['Persistent rise in the general price level', 'Cause: demand-pull, explained', 'Cause: cost-push, explained', 'Effect: fall in purchasing power or fixed-income earners lose', 'A second valid effect'],
    },
    {
      topic: 'Money',
      question: 'Explain four functions of money.',
      marks: 8,
      modelAnswer:
        '1. Medium of exchange: money is accepted in payment for goods and services, which removes the need for barter.\n2. Unit of account (measure of value): the value of goods and services is stated in money, so they can be compared.\n3. Store of value: money can be kept and used later to buy things.\n4. Standard of deferred payment: debts to be paid in the future are stated in money.',
      markingPoints: ['Medium of exchange, explained', 'Unit of account or measure of value, explained', 'Store of value, explained', 'Standard of deferred payment, explained'],
    },
  ],
  government: [
    {
      topic: 'Democracy',
      question: 'Define democracy and explain four of its features.',
      marks: 10,
      modelAnswer:
        'Democracy is a system of government in which power belongs to the people, who rule through representatives they elect; it is often described as government of the people, by the people and for the people.\n\nFeatures:\n- Periodic elections that are free and fair.\n- The rule of law: everyone, including leaders, is subject to the law.\n- Fundamental human rights are protected, such as freedom of speech and association.\n- Separation of powers and an independent judiciary.\n(Also: more than one political party; a free press; majority rule with respect for minorities.)',
      markingPoints: ['Definition: government by the people, through elected representatives', 'Feature: periodic free and fair elections', 'Feature: rule of law', 'Feature: protection of fundamental human rights', 'A fourth valid feature, explained'],
    },
    {
      topic: 'Separation of powers',
      question: 'Explain the principle of separation of powers and state two of its advantages.',
      marks: 8,
      modelAnswer:
        'Separation of powers means that the powers of government are divided among three organs, each with its own functions and personnel: the legislature makes laws, the executive carries them out, and the judiciary interprets them and settles disputes.\n\nAdvantages:\n- It prevents power from being concentrated in one person or body, which guards against dictatorship.\n- It protects the rights and liberty of citizens.\n(Also: each organ specialises in its work; together with checks and balances, each organ can control the others.)',
      markingPoints: ['Powers divided among the legislature, executive and judiciary', 'The function of each organ', 'Different personnel for each organ', 'Advantage: prevents concentration of power or tyranny', 'A second valid advantage'],
    },
    {
      topic: 'Systems of government',
      question: 'Distinguish between a unitary and a federal system of government, giving one example of a country that uses each.',
      marks: 6,
      modelAnswer:
        'In a unitary system, all governmental power is held by one central government. Any local or regional bodies get their powers from it, and it can change or withdraw them. Example: Ghana or the United Kingdom.\n\nIn a federal system, power is shared by the constitution between a central government and component units such as states, each supreme in its own area. The constitution is usually written and rigid. Example: Nigeria or the United States.',
      markingPoints: ['Unitary: power concentrated in one central government', 'Local units in a unitary state get their powers from the centre', 'Federal: powers shared by the constitution between centre and states', 'Correct example of each'],
    },
    {
      topic: 'Political parties',
      question: 'Explain four functions of political parties.',
      marks: 8,
      modelAnswer:
        '1. They sponsor candidates for elections, presenting choices to voters.\n2. They bring together and express the interests of different groups (interest aggregation).\n3. They educate and mobilise citizens about political issues and their rights.\n4. The winning party forms the government, while the others act as the opposition and criticise it.\n(Also: they recruit and train future leaders.)',
      markingPoints: ['Sponsoring candidates for elections', 'Aggregating and expressing interests', 'Political education and mobilisation', 'Forming the government or acting as the opposition'],
    },
  ],
}

// The questions in the shape the Theory screen takes (src/components/Theory.jsx),
// one "module" per subject.
export function theoryItems(subjects) {
  const list = Object.keys(WAEC_THEORY)
  return list.flatMap((subject, s) =>
    WAEC_THEORY[subject].map((q, i) => ({
      ...q,
      id: `waec-theory-${subject}-${i}`,
      moduleIndex: s,
      moduleTitle: `${subjects[subject]} · ${q.topic}`,
      sourcePages: [],
    })),
  )
}
