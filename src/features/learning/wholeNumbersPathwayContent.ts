/** Original teaching material, not a published assessment bank. Human review required.
 * Parent skill codes remain authoritative for recorded practice and mastery. */
export type PathwayExample = { prompt: string; steps: { title: string; text: string; math: string }[]; answer: string };
export type PathwaySection = {
  id: string; skillCode: string; group: string; title: string; goal: string;
  discover: string; notice: string; explanation: string; rule: string; misconception: string;
  visual: string; visualTask: string; examples: PathwayExample[];
};
export const WHOLE_NUMBERS_TOPIC = 'WHOLE-NUMBERS';
export const WHOLE_NUMBERS_PATHWAY_REVIEW_STATUS = 'draft' as const;
const firstFive: PathwaySection[] = [
  {
    "id": "T1-WN-01",
    "skillCode": "G9-NUM-REAL-IRRATIONAL",
    "group": "Number systems",
    "title": "Number families",
    "goal": "Sort different kinds of numbers and explain where they belong.",
    "discover": "Imagine you're keeping score at a soccer match. Your team has 3 goals. Your phone has R0 airtime. Your score difference might be −2. At the tuck shop you could pay R2.50. They're all numbers, but they don't all belong to the same family.",
    "notice": "Which of these numbers can you count on your fingers? Which need a minus sign or a fraction?",
    "explanation": "Think of number families like boxes inside bigger boxes. Counting numbers fit inside whole numbers. Whole numbers fit inside integers, and integers fit inside rational numbers. Rational numbers can be written as a fraction of two integers, with a nonzero bottom number. Irrational numbers cannot. Both are real numbers.",
    "rule": "Counting numbers: 1, 2, 3, …; whole numbers: 0, 1, 2, …; integers: …, −2, −1, 0, 1, 2, …; rational numbers: \\(\\frac{a}{b}\\), with integers a, b and b ≠ 0.",
    "misconception": "A number can belong to more than one family. For example, 3 is natural, whole, integer and rational. In this course natural numbers start at 1.",
    "visual": "families",
    "visualTask": "Choose a number. Predict the smallest family it fits into, then check.",
    "examples": [
      {
        "prompt": "What is the smallest number family that contains 2?",
        "steps": [
          {
            "title": "Look at the number",
            "text": "It is a positive counting number.",
            "math": ""
          },
          {
            "title": "Find its smallest family",
            "text": "Counting numbers start at 1.",
            "math": ""
          },
          {
            "title": "Check the bigger families",
            "text": "It is also whole, integer and rational.",
            "math": ""
          }
        ],
        "answer": "Natural numbers"
      },
      {
        "prompt": "Which is the smallest family for \\(-3\\)?",
        "steps": [
          {
            "title": "Look at the sign",
            "text": "It is negative.",
            "math": ""
          },
          {
            "title": "Look for a fraction or decimal",
            "text": "It is an exact negative counting value, without a fractional part.",
            "math": ""
          },
          {
            "title": "Choose the family",
            "text": "Negative whole-valued numbers are integers.",
            "math": ""
          }
        ],
        "answer": "Integers"
      },
      {
        "prompt": "Which family is the smallest one for \\(\\frac{9}{2}\\)?",
        "steps": [
          {
            "title": "Look at the fraction",
            "text": "The top and bottom are integers.",
            "math": ""
          },
          {
            "title": "Check its value",
            "text": "An odd number divided by 2 has a half left over.",
            "math": "\\frac{9}{2}=4.5"
          },
          {
            "title": "Choose the family",
            "text": "It is rational, but it is not an integer.",
            "math": ""
          }
        ],
        "answer": "Rational numbers"
      }
    ]
  },
  {
    "id": "T1-WN-02",
    "skillCode": "G9-NUM-REAL-IRRATIONAL",
    "group": "Number systems",
    "title": "Rational and irrational numbers",
    "goal": "Tell the difference between decimals that stop, repeat or do neither.",
    "discover": "At a spaza shop, you split R10 equally between 3 friends. Your calculator keeps showing 3.333… . Another time you split R10 between 4 and it stops at 2.5. What is different about those answers?",
    "notice": "Can a decimal that goes on forever still be a fraction?",
    "explanation": "A rational number can be written as a fraction of two integers, with a nonzero bottom number. Its decimal either stops or repeats a pattern forever. An irrational decimal never stops and never settles into a repeating pattern. A square root of a non-perfect square is one example.",
    "rule": "Stopping and repeating decimals are rational. Non-terminating, non-repeating decimals are irrational.",
    "misconception": "A decimal that never ends is not automatically irrational. For example, 0.333… = 1/3 is rational because the 3 repeats.",
    "visual": "decimals",
    "visualTask": "Choose a fraction or a square root. Watch what the digits do and decide which family it belongs to.",
    "examples": [
      {
        "prompt": "Write \\(\\frac{13}{4}\\) as a decimal.",
        "steps": [
          {
            "title": "Read the fraction",
            "text": "The fraction means divide.",
            "math": "13\\div 4"
          },
          {
            "title": "Split it up",
            "text": "Divide the multiple of 4, then deal with the last quarter.",
            "math": "\\frac{12}{4}+\\frac{1}{4}"
          },
          {
            "title": "Put it together",
            "text": "The quarter is 0.25.",
            "math": "3+0.25=3.25"
          }
        ],
        "answer": "3.25"
      },
      {
        "prompt": "Classify \\(4+\\frac{1}{3}\\).",
        "steps": [
          {
            "title": "Rewrite it",
            "text": "Put both parts over a common bottom number.",
            "math": "\\frac{13}{3}"
          },
          {
            "title": "Look for the pattern",
            "text": "The decimal has repeating 3s.",
            "math": ""
          },
          {
            "title": "Choose the family",
            "text": "Repeating decimals are rational.",
            "math": ""
          }
        ],
        "answer": "Rational, because it is a fraction of integers."
      },
      {
        "prompt": "Which is true of \\(\\sqrt{27}\\)?",
        "steps": [
          {
            "title": "Look for perfect squares",
            "text": "It lies between two consecutive squares.",
            "math": "5^{2}<27<6^{2}"
          },
          {
            "title": "Check the root",
            "text": "It is between two consecutive whole numbers; the radicand is not a perfect square.",
            "math": ""
          },
          {
            "title": "Name the family",
            "text": "A square root of a positive non-perfect square is irrational.",
            "math": ""
          }
        ],
        "answer": "Irrational"
      }
    ]
  },
  {
    "id": "T1-WN-03",
    "skillCode": "G9-NUM-WHOLE-HCF-LCM",
    "group": "Factors and multiples",
    "title": "Prime factorisation",
    "goal": "Break a number into its prime factors.",
    "discover": "At a school fundraiser, there are 24 boerewors rolls to pack into equal bags. You could make 2 bags of 12, or 4 bags of 6. Keep breaking each number down until you can’t split it into smaller factors other than 1.",
    "notice": "Will two different ways of splitting 24 end with the same prime numbers?",
    "explanation": "A prime number is bigger than 1 and has exactly two positive factors: 1 and itself. A composite number can be split into smaller factors. Keep splitting until every factor is prime. The order of the prime factors can change, but the prime factorisation is unique.",
    "rule": "For example, \\(24=2\\times 12=2\\times2\\times6=2^{3}\\times3\\).",
    "misconception": "1 is not prime. Do not stop the factor tree while a branch can still split into smaller factors.",
    "visual": "factorTree",
    "visualTask": "Pick a starting number and split one composite number at a time. Stop when every leaf is prime.",
    "examples": [
      {
        "prompt": "Which is the prime factorisation of 24?",
        "steps": [
          {
            "title": "Find a factor",
            "text": "Start with 2 because the number is even.",
            "math": "24=2\\times 12"
          },
          {
            "title": "Keep splitting",
            "text": "Break every composite number into smaller factors.",
            "math": "2\\times 2\\times 2\\times 3"
          },
          {
            "title": "Group equal primes",
            "text": "Write repeated factors as powers.",
            "math": "2^{3}\\times 3"
          }
        ],
        "answer": "\\(2^{3}\\times 3\\)"
      },
      {
        "prompt": "How many factors of 2 are in the prime factorisation of 24?",
        "steps": [
          {
            "title": "Break the number down",
            "text": "Divide by 2 while the result is still even.",
            "math": ""
          },
          {
            "title": "Count the 2s",
            "text": "These are the prime factors.",
            "math": "2\\times 2\\times 2\\times 3"
          },
          {
            "title": "Read the count",
            "text": "The exponent of 2 tells you the number of factors of 2.",
            "math": "2^{3}\\times 3"
          }
        ],
        "answer": "3"
      },
      {
        "prompt": "In a factor tree for 42, one branch is 6. What must the other branch be?",
        "steps": [
          {
            "title": "Read the tree",
            "text": "The two branches have to multiply to the starting number.",
            "math": ""
          },
          {
            "title": "Find the missing branch",
            "text": "Divide the starting number by the known factor.",
            "math": "42\\div6=7"
          },
          {
            "title": "Check",
            "text": "Multiply the two branches back together.",
            "math": "6\\times7=42"
          }
        ],
        "answer": "7"
      }
    ]
  },
  {
    "id": "T1-WN-04",
    "skillCode": "G9-NUM-WHOLE-HCF-LCM",
    "group": "Factors and multiples",
    "title": "Highest common factor",
    "goal": "Find the biggest number that divides into two numbers.",
    "discover": "Your class has 24 naartjies and 36 juice boxes for a sports day. You want to make the greatest possible number of identical snack packs, with nothing left over. How many packs can you make?",
    "notice": "We need a number that divides into both 24 and 36. Which one is the biggest?",
    "explanation": "The highest common factor (HCF) is the biggest number that divides exactly into both numbers. List their factors, or break the numbers into primes and keep the prime factors they share. For prime powers, keep the smaller exponent of each shared prime.",
    "rule": "HCF of 24 and 36: \\(24=2^{3}\\times3\\), \\(36=2^{2}\\times3^{2}\\), so \\(\\text{HCF}=2^{2}\\times3=12\\).",
    "misconception": "The HCF is a divider, not a multiple. It cannot be bigger than the smaller starting number.",
    "visual": "hcf",
    "visualTask": "Change the two snack amounts. See which numbers divide into both. Pick the biggest common factor.",
    "examples": [
      {
        "prompt": "Find the HCF of 6 and 9.",
        "steps": [
          {
            "title": "Find the prime factors",
            "text": "Break each number into primes.",
            "math": "\\begin{aligned}6&=2\\times3\\\\9&=3^2\\end{aligned}"
          },
          {
            "title": "Keep only what they share",
            "text": "Use the smaller number of each shared prime.",
            "math": "3"
          },
          {
            "title": "Multiply the shared factors",
            "text": "This is the greatest common factor.",
            "math": "3=3"
          }
        ],
        "answer": "3"
      },
      {
        "prompt": "There are 12 oranges and 16 apples. What is the greatest number of identical fruit bags with nothing left?",
        "steps": [
          {
            "title": "Find the prime factors",
            "text": "Break each number into primes.",
            "math": "12=2^{2}\\times 3\\quad 16=2^{4}"
          },
          {
            "title": "Keep only what they share",
            "text": "Use the smaller number of each shared prime.",
            "math": "2^{2}"
          },
          {
            "title": "Multiply the shared factors",
            "text": "This is the greatest common factor.",
            "math": "2^{2}=4"
          }
        ],
        "answer": "4"
      },
      {
        "prompt": "A teacher makes the greatest possible number of equal packs from 20 pens and 25 pencils. How many pens go in each pack?",
        "steps": [
          {
            "title": "Find the number of packs",
            "text": "Use the HCF of the two amounts.",
            "math": "5\\text{ packs}"
          },
          {
            "title": "Divide the pens",
            "text": "Share the pens across all packs.",
            "math": "20\\div5=4"
          },
          {
            "title": "Check both amounts",
            "text": "Each pack has 4 pens and 5 pencils. Nothing is left.",
            "math": ""
          }
        ],
        "answer": "4"
      }
    ]
  },
  {
    "id": "T1-WN-05",
    "skillCode": "G9-NUM-WHOLE-HCF-LCM",
    "group": "Factors and multiples",
    "title": "Lowest common multiple",
    "goal": "Find the first positive multiple two numbers have in common.",
    "discover": "Imagine a taxi leaves the rank every 6 minutes and a bus leaves every 8 minutes. They both leave now. When is the first time they leave together again? These are made-up timetables, but the maths works for any repeated events.",
    "notice": "List the next few times for each. Where do they first meet?",
    "explanation": "The lowest common multiple (LCM) is the first positive number that is a multiple of both starting numbers. You can list multiples or use prime factorisation. Keep every prime needed by either number, with the bigger exponent of each prime.",
    "rule": "LCM of 6 and 8: \\(6=2\\times3\\), \\(8=2^{3}\\), so \\(\\text{LCM}=2^{3}\\times3=24\\).",
    "misconception": "The LCM isn't always the two numbers multiplied together. For 6 and 8, the LCM is 24, not 48.",
    "visual": "lcm",
    "visualTask": "Change the two event intervals. Find the first positive time they meet, then reveal the answer.",
    "examples": [
      {
        "prompt": "Find the LCM of 4 and 6.",
        "steps": [
          {
            "title": "Find the prime factors",
            "text": "Split both numbers into prime factors.",
            "math": "4=2^{2}\\quad 6=2\\times 3"
          },
          {
            "title": "Take enough of every prime",
            "text": "Use the larger exponent for each prime that appears.",
            "math": "2^{2}\\times 3"
          },
          {
            "title": "Multiply",
            "text": "This gives the first positive common multiple.",
            "math": "2^{2}\\times 3=12"
          }
        ],
        "answer": "12"
      },
      {
        "prompt": "Two lights flash every 9 seconds and 12 seconds. They flash together now. After how many seconds do they next flash together?",
        "steps": [
          {
            "title": "Find the prime factors",
            "text": "Split both numbers into prime factors.",
            "math": "9=3^{2}\\quad 12=2^{2}\\times 3"
          },
          {
            "title": "Take enough of every prime",
            "text": "Use the larger exponent for each prime that appears.",
            "math": "2^{2}\\times 3^{2}"
          },
          {
            "title": "Multiply",
            "text": "This gives the first positive common multiple.",
            "math": "2^{2}\\times 3^{2}=36"
          }
        ],
        "answer": "36"
      },
      {
        "prompt": "Two practices repeat every 16 and 20 days. If both happen today, how many times will the first practice repeat by the next day they coincide? Do not count today.",
        "steps": [
          {
            "title": "Find when they meet",
            "text": "Use the lowest common multiple.",
            "math": "80\\text{ days}"
          },
          {
            "title": "Count first-practice intervals",
            "text": "Divide that time by the first interval.",
            "math": "80\\div16=5"
          },
          {
            "title": "Check",
            "text": "That includes the meeting day, but not today.",
            "math": ""
          }
        ],
        "answer": "5"
      }
    ]
  }
];

function worked(prompt: string, answer: string, ...steps: [string, string, string][]): PathwayExample {
  return { prompt, answer, steps: steps.map(([title, text, math]) => ({ title, text, math })) };
}
const ratio = 'G9-NUM-RATIO-RATE';
const proportion = 'G9-NUM-DIRECT-INVERSE-PROPORTION';
const finance = 'G9-NUM-FINANCIAL-APPLICATIONS';
function section(n: number, skillCode: string, group: string, title: string, goal: string, discover: string, notice: string, explanation: string, rule: string, misconception: string, visual: string, visualTask: string, examples: PathwayExample[]): PathwaySection {
  return { id: 'T1-WN-' + String(n).padStart(2, '0'), skillCode, group, title, goal, discover, notice, explanation, rule, misconception, visual, visualTask, examples };
}
const additional: PathwaySection[] = [
  section(6, ratio, 'Ratio and rate', 'Ratios and equivalent ratios', 'Compare quantities fairly and share an amount in a given ratio.',
    'At the school soccer tournament, you mix 2 cups of juice concentrate with 3 cups of water. You need more for the whole team, but the taste must stay the same.',
    'If you double the water, what must happen to the concentrate?',
    'A ratio compares amounts. Keep the order the same. Multiply or divide both parts by the same number to keep the comparison. To share an amount, count the total parts first.',
    'For a ratio 2:3, there are 5 parts in total. One part = total ÷ 5.',
    'Adding the same amount to both parts does not normally keep the ratio the same.', 'ratio', 'Scale the recipe. Watch both parts grow together.', [
    worked('Simplify 12:18.', '2:3', ['Find a shared factor','Both numbers divide by 6.',"12 \\div  6 = 2"], ['Do the same to the other side','Keep the order.',"18 \\div  6 = 3"], ['Write the new ratio','It cannot be simplified further.',"2:3"]),
    worked('Share R150 between two teams in the ratio 2:3.', 'R60 and R90', ['Count the parts','Add the two numbers in the ratio.',"2 + 3 = 5"], ['Find one part','Split the money into five equal parts.',"150 \\div  5 = 30"], ['Find each share','Give two parts to one team and three to the other.',"2 \\times  30 = 60; 3 \\times  30 = 90"]),
    worked('A learner changes 2:3 to 4:5 by adding 2 to each side. Is the mix the same?', 'No. Doubling would give 4:6.', ['Test an equivalent ratio','Multiply both original parts by 2.',"2:3 = 4:6"], ['Compare','The new mix has less water per four cups of concentrate.',"4:5 \\ne  4:6"], ['Explain','The same multiplier, not the same addition, preserves the ratio.',""])
  ]),
  section(7, ratio, 'Ratio and rate', 'Unit rates', 'Compare prices, distance and time using one common unit.',
    'Two shops sell the same snacks: four for R20 or six for R27. Which is the better price per snack?',
    'The bigger pack costs more. Does that mean every snack costs more?',
    'A rate compares different units, like rand per item or kilometres per hour. Divide to find the amount for one unit. Compare like with like.',
    'Unit rate = total amount ÷ number of units.',
    'Do not compare total prices when pack sizes differ.', 'rate', 'Change the pack size and see the price per snack.', [
    worked('Four snacks cost R20. What is the price per snack?', 'R5 per snack', ['Identify the units','We need rand for one snack.',"R20 \\div  4"], ['Divide','Share the cost evenly.',"20 \\div  4 = 5"], ['Label it','The unit matters.',"\\text{R5 per snack}"]),
    worked('A taxi covers 90 km in 1.5 hours. Find its average speed.', '60 km/h', ['Choose the rate','Distance per hour.',"90 \\div  1.5"], ['Divide','Find how far it travels in one hour on average.',"90 \\div  1.5 = 60"], ['Include units','It is an average, not a constant speed.',"60\\,\\text{km/h}"]),
    worked('Shop A sells 4 snacks for R20; B sells 6 for R27. You need 12. Which costs less?', 'Shop B, by R6', ['Find A’s unit price','Divide cost by quantity.',"20 \\div  4 = 5"], ['Find B’s unit price','Compare per snack.',"27 \\div  6 = 4.50"], ['Compare 12 snacks','Three A packs cost R60; two B packs cost R54.',"60 - 54 = 6"])
  ]),
  section(8, proportion, 'Proportion', 'Direct proportion', 'Work out missing quantities when both grow by the same factor.',
    'Imagine the photocopy shop charges R2 for every page. Double the pages, double the cost.',
    'What happens to the cost if you print three times as many pages?',
    'In direct proportion the amount per one unit stays the same. The graph is a straight line through zero. If one amount doubles, so does the other.',
    '\\(y=kx\\). Here x is the number of units, k the amount per unit and y the total in the output unit. For pages at R2 per page, \\(x=4\\) gives \\(y=8\\) rand.',
    'A straight line with a fixed starting fee is not direct proportion.', 'direct', 'Choose how many pages you print and follow the graph.', [
    worked('3 notebooks cost R24 at one fixed price each. Find the cost of 7.', 'R56', ['Find one','Divide cost by number.',"24 \\div  3 = 8"], ['Scale up','Multiply by seven.',"8 \\times  7 = 56"], ['Check','Seven is more than three, so the cost should be more.',""]),
    worked('A recipe for 4 people uses 300 g of flour. Find the amount for 10.', '750 g', ['Find one serving','Divide by 4.',"300 \\div  4 = 75"], ['Find ten','Multiply by 10.',"75 \\times  10 = 750"], ['Check the units','The amount is still in grams.',"750 g"]),
    worked('Is a R10 delivery fee plus R3 per item a direct proportion?', 'No. Zero items still gives a R10 fee in this model.', ['Write the rule','There is a starting amount.',"y=10+3x"], ['Test zero','Direct proportion must go through zero.',"y=10+3(0)=10"], ['Explain','The fixed fee means the cost per item is not constant.',""])
  ]),
  section(9, proportion, 'Proportion', 'Inverse proportion', 'Work out how time changes when the same job is shared.',
    'Four friends take six hours to paint a wall. If eight equally quick friends work together on the same wall, they should finish sooner.',
    'If the number of workers doubles, will the time double or halve?',
    'When the total work stays the same and everybody works at the same rate, workers × time stays constant. More workers means less time.',
    '\\(xy=k\\). Here x is the positive number of workers, y is time in hours and k is the fixed job size in worker-hours. Divide the fixed total by x to recover the time.',
    'Inverse proportion needs the same total work and equal work rates.', 'inverse', 'Change the number of workers on a 24 worker-hour job.', [
    worked('4 workers need 6 hours. How long for 8 equally quick workers?', '3 hours', ['Find total work','Multiply workers by time.',"4 \\times  6 = 24"], ['Share the work','Divide by the new number of workers.',"24 \\div  8 = 3"], ['Check','Twice the workers, half the time.',"8 \\times  3 = 24"]),
    worked('A trip of 180 km takes 3 hours at 60 km/h. How long at an average of 90 km/h?', '2 hours', ['Keep distance fixed','Speed × time gives distance.',"60 \\times  3 = 180"], ['Find the new time','Divide distance by speed.',"180 \\div  90 = 2"], ['Check','A higher average speed takes less time.',"90 \\times  2 = 180"]),
    worked('Three workers need 8 hours. Can six workers finish in 3 hours at the same rate?', 'No. They need 4 hours.', ['Find required work','Use worker-hours.',"3 \\times  8 = 24"], ['Test the claim','Six workers for three hours do only 18 worker-hours.',"6 \\times  3 = 18"], ['Find the right time','Divide the fixed work by six.',"24 \\div  6 = 4"])
  ]),
  section(10, finance, 'Financial maths', 'Percentages and decimal fractions', 'Switch between fractions, decimals and percentages and calculate change.',
    'You scored 18 out of 24 on a class activity. A percentage helps you compare that score with someone who wrote a test out of 40.',
    'How many out of 100 would your score be?',
    'Percent means out of 100. To turn a decimal into a percentage, multiply by 100. To find a percentage of an amount, divide the percent by 100 and multiply.',
    '\\(p\\% = \\frac{p}{100}\\). Change percentage = change ÷ original × 100.',
    'For percentage change, divide by the original amount, not the new amount.', 'percent', 'Move the slider and see how many of 100 squares are shaded.', [
    worked('Write 18 out of 24 as a percentage.', '75%', ['Make a fraction','Score over total.',"\\frac{18}{24}"], ['Divide','Reduce or use the decimal.',"18 \\div  24 = 0.75"], ['Convert','Multiply by 100.',"0.75 \\times  100 = 75\\%"]),
    worked('Find 15% of R240.', 'R36', ['Convert','Write 15% as a decimal.',"15 \\div  100 = 0.15"], ['Multiply','Find the part of the amount.',"0.15 \\times  240 = 36"], ['Check','It should be less than R240.',"R36"]),
    worked('A price rises from R80 to R100, then falls back to R80. Are the percentage changes equal?', 'No: 25% increase, 20% decrease.', ['Find the rise','Divide the R20 rise by the starting R80.',"20 \\div  80 \\times  100 = 25\\%"], ['Find the fall','The new starting price is R100.',"20 \\div  100 \\times  100 = 20\\%"], ['Explain','The same rand change has different starting amounts.',""])
  ]),
  section(11, finance, 'Financial maths', 'Discounts and VAT', 'Read a receipt and work out discounted and tax-inclusive or exclusive amounts.',
    'A shop advertises 20% off a R250 pair of takkies. A different receipt lists an amount before adding a given 15% VAT.',
    'Which amount should a percentage be calculated from?',
    'A discount reduces the starting price. VAT is added to the price before VAT when the question says the price excludes tax. To undo VAT, divide by the multiplier. Use the rate given in the question.',
    'Discounted price = original × (1 − rate). Inclusive price = exclusive × (1 + VAT rate).',
    'Do not add VAT again to a price that already includes it.', 'discount', 'Change the discount on an imaginary R250 item.', [
    worked('A R250 item has a 20% discount. Find the sale price.', 'R200', ['Find the discount','Turn 20% into 0.20.',"250 \\times  0.20 = 50"], ['Subtract','Take the saving off the original.',"250 - 50 = 200"], ['Check','The final price is lower.',"R200"]),
    worked('The price before VAT is R300. Use a given VAT rate of 15%. Find the total.', 'R345', ['Find the tax','Multiply the exclusive price by the given rate.',"300 \\times  0.15 = 45"], ['Add','VAT increases the total.',"300 + 45 = 345"], ['Check','The multiplier is 1.15.',"300 \\times  1.15 = 345"]),
    worked('R230 already includes 15% VAT. Find the price before VAT.', 'R200', ['Identify the multiplier','The total is 115% of the original.',"115\\% = 1.15"], ['Undo multiplication','Divide by the multiplier.',"230 \\div  1.15 = 200"], ['Check','Adding R30 VAT brings it back to R230.',"200 \\times  1.15 = 230"])
  ]),
  section(12, finance, 'Financial maths', 'Profit and loss', 'Work out how much a business gains or loses and express it as a percentage.',
    'At a school fundraiser you buy ingredients for R120 and sell all the sandwiches for R180.',
    'Is all R180 profit? What did it cost to make the sandwiches?',
    'Profit is selling income minus cost when income is greater. Loss is cost minus selling income when cost is greater. Divide the profit or loss by cost to find its percentage.',
    'Profit = selling price − cost price. Profit % = profit ÷ cost × 100.',
    'Revenue is not profit: subtract the costs first.', 'profit', 'Change the selling price of an item that costs R80.', [
    worked('Make sandwiches for R120 and sell them for R180. Find the profit.', 'R60', ['Identify income','Sales bring in R180.',"180"], ['Subtract costs','Take away the amount spent.',"180 - 120 = 60"], ['Label the result','Income is more than cost.',"\\text{R60 profit}"]),
    worked('An item costs R80 and sells for R100. Find profit percentage.', '25%', ['Find the profit','Subtract cost.',"100 - 80 = 20"], ['Compare to cost','Divide by R80, not R100.',"20 \\div  80 = 0.25"], ['Convert','Multiply by 100.',"0.25 \\times  100 = 25\\%"]),
    worked('Two stalls each earn R50 profit. A spent R100; B spent R200. Which has a higher profit percentage?', 'Stall A: 50% versus 25%', ['Calculate A','Use its own cost.',"50 \\div  100 \\times  100 = 50\\%"], ['Calculate B','Use its own cost.',"50 \\div  200 \\times  100 = 25\\%"], ['Explain','Equal rand profit is not always equal percentage profit.',""])
  ]),
  section(13, finance, 'Financial maths', 'Budgets and accounts', 'Read income and expenses and tell if a budget balances.',
    'You have R300 to spend this month. Data costs R80, transport R100 and snacks R60. You want to save the rest.',
    'How much can you save without spending more than you have?',
    'Income is money coming in. Expenses are money going out. A balance is what is left after subtracting expenses from income. A negative balance means spending exceeds income.',
    'Balance = income − total expenses.',
    'A planned saving counts as an allocation; do not count the same money twice.', 'budget', 'Change transport spending and watch what stays available.', [
    worked('Income is R300; expenses are R80, R100 and R60. Find the balance.', 'R60 left', ['Add expenses','Combine all amounts going out.',"80 + 100 + 60 = 240"], ['Subtract from income','Use the total expense amount.',"300 - 240 = 60"], ['Interpret','A positive balance can be saved or allocated.',"R60"]),
    worked('Income is R450; expenses are R250 and R230. Find the balance.', '−R30; R30 short', ['Add expenses','Find total spent.',"250 + 230 = 480"], ['Subtract','Compare to income.',"450 - 480 = -30"], ['Explain the sign','Expenses are R30 more than income.',""]),
    worked('Your R300 budget has R240 expenses. You want to save R80. How much must you cut expenses?', 'R20', ['Find the available money','Use income minus expenses.',"300 - 240 = 60"], ['Compare with goal','Your saving target is R80.',"80 - 60 = 20"], ['Check a revised budget','Expenses of R220 leave R80.',"300 - 220 = 80"])
  ]),
  section(14, finance, 'Financial maths', 'Simple interest', 'Calculate interest on the original amount and the final balance.',
    'Imagine saving R500 with a pretend account that pays 10% simple interest each year. Every year the interest is calculated on the original R500.',
    'Does the amount added each year change?',
    'With simple interest, each year earns the same amount on the starting principal. Multiply principal by the rate and time. Add that interest to the principal.',
    '\\(I=Prt\\) and \\(A=P+I\\), P is the starting principal, I the interest earned and A the total, all in the same currency. Write r as a decimal per period and count t in matching periods. The rule assumes a fixed principal and rate.',
    'Do not calculate interest on interest for simple interest.', 'simple', 'Change the number of years and see the equal additions.', [
    worked('Find the simple interest on R500 at 10% per year for 3 years.', 'R150', ['Convert the rate','10% is 0.10.',"10 \\div  100 = 0.10"], ['Find one year','Multiply original amount by rate.',"500 \\times  0.10 = 50"], ['Multiply by time','Three equal amounts.',"50 \\times  3 = 150"]),
    worked('R800 earns 5% simple interest per year for 2 years. Find the final balance.', 'R880', ['Find interest','Use the given rate and time.',"800 \\times  0.05 \\times  2 = 80"], ['Add to principal','The question asks for total.',"800 + 80 = 880"], ['Check','Interest is R40 each year.',"R880"]),
    worked('An amount of R1 000 earns R180 simple interest in 3 years. Find the annual rate.', '6% per year', ['Find yearly interest','Spread interest equally over 3 years.',"180 \\div  3 = 60"], ['Compare to principal','Divide by the original R1 000.',"60 \\div  1000 = 0.06"], ['Convert','Multiply by 100.',"0.06 \\times  100 = 6\\%"])
  ]),
  section(15, finance, 'Financial maths', 'Compound interest', 'Follow repeated percentage growth and compare it with simple interest.',
    'In a made-up savings example, R500 grows by 10% each year. The second year earns interest on the new balance, not only the original amount.',
    'Is the second year’s interest bigger or smaller than the first?',
    'Multiply the latest balance by the growth factor for each period. After the first year you have one factor, after two years you have two, and after three years you have three. The exponent counts the number of times you multiply.',
    '\\[\\begin{aligned}A_1&=P(1+r)\\\\ A_2&=A_1(1+r)=P(1+r)^2\\\\ A_n&=P(1+r)^n\\end{aligned}\\] Here \\(P\\) is the starting amount, \\(r\\) is the annual rate as a decimal, and \\(n\\) is the number of years. \\(A_n\\) is the balance after n years. The interest earned is \\(A_n-P\\), in the same currency as P. This model uses the same rate each year and assumes no deposits or withdrawals.',
    'Keep the rate and period consistent and round money only at the end.', 'compound', 'Move through the years and compare simple and compound growth.', [
    worked('R500 grows at 10% compounded annually. Find its value after 2 years.', 'R605', ['Year 1','Increase the original by 10%.',"500 \\times  1.10 = 550"], ['Year 2','Increase the new amount by 10%.',"550 \\times  1.10 = 605"], ['Check','Use the growth factor twice.',"500(1.10)^{2}=605"]),
    worked('R1 000 grows at 5% compounded annually for 2 years. How much interest is earned?', 'R102.50', ['Find the growth factor','Add the rate to one.',"1 + 0.05 = 1.05"], ['Find total','Use the factor for both years.',"1000(1.05)^{2}=1102.50"], ['Subtract principal','Interest is the amount gained.',"1102.50 - 1000 = 102.50"]),
    worked('Compare R500 at 10% simple and compound interest for 2 years.', 'Compound gives R5 more.', ['Find simple total','Two equal R50 increases.',"500 + 50 \\times  2 = 600"], ['Find compound total','Grow the new balance in year two.',"500(1.10)^{2}=605"], ['Explain','The extra R5 is interest on last year’s R50.',"605 - 600 = 5"])
  ]),
  section(16, finance, 'Financial maths', 'Loans and hire purchase', 'Calculate total payments and compare them with a cash price.',
    'A shop lets you pay R200 upfront for a bike and then R100 a month for 12 months. The cash price is R1 100.',
    'Is paying R100 a month the same as paying R1 100 in total?',
    'In a hire purchase question, add the deposit to every instalment and any stated fees. Compare that total with the cash price. Read each condition before calculating.',
    'Total paid = deposit + (monthly instalment × months) + stated fees.',
    'A deposit is part of the total paid; do not subtract it twice.', 'hire', 'Choose how many R100 instalments follow a R200 deposit.', [
    worked('Deposit R200, followed by R100 monthly for 12 months. Find total paid.', 'R1 400', ['Find instalment total','Multiply monthly amount by months.',"100 \\times  12 = 1200"], ['Add deposit','Include the payment upfront.',"1200 + 200 = 1400"], ['Check','All payments are accounted for.',"R1 400"]),
    worked('A phone costs R1 500 cash or R300 deposit and 10 payments of R150. Find extra cost.', 'R300 more', ['Total instalments','Multiply the two values.',"10 \\times  150 = 1500"], ['Add deposit','Find the full amount paid.',"1500 + 300 = 1800"], ['Compare','Subtract cash price.',"1800 - 1500 = 300"]),
    worked('Option A is R200 deposit plus 12 × R100. Option B is R100 deposit plus 10 × R135. Which total is lower?', 'A by R50', ['Calculate A','Add all payments.',"200 + 12 \\times  100 = 1400"], ['Calculate B','Do the same.',"100 + 10 \\times  135 = 1450"], ['Compare the totals','Lower monthly payments alone do not tell the full story.',"1450 - 1400 = 50"])
  ]),
  section(17, finance, 'Financial maths', 'Exchange rates', 'Convert between currencies using the rate supplied.',
    'Imagine a school exchange trip where the question says 1 US dollar costs R18. You need to work out what a US$5 item costs in rand.',
    'If a dollar costs R18, should five dollars cost more or less than R18?',
    'Read the exchange rate as a unit rate. If 1 foreign unit costs R18, multiply foreign currency by 18 to get rand. Divide rand by 18 to go back.',
    'Using the given example R18 per US$1: rand = dollars × 18; dollars = rand ÷ 18.',
    'Do not use a memorised real-world rate; use the rate supplied in the question.', 'exchange', 'Change the dollar amount at the fictional rate of R18 per US$1.', [
    worked('At an example rate of R18 per US$1, convert US$5 to rand.', 'R90', ['Read the rate','Each dollar costs R18.',"1\\,\\text{USD}=\\text{R18}"], ['Multiply','There are five dollars.',"5 \\times  18 = 90"], ['Label the currency','The answer is in rand.',"R90"]),
    worked('Convert R360 to dollars at the same example rate.', 'US$20', ['Choose the direction','We have rand and want dollars.',"360 \\div  18"], ['Divide','Each dollar uses R18.',"360 \\div  18 = 20"], ['Check','Convert back to rand.',"20 \\times  18 = 360"]),
    worked('At R18 per US$1, a US$10 item has a R25 delivery fee. Does R200 cover it?', 'No. R205 in total, so R5 short.', ['Convert item price','Use the given rate.',"10 \\times  18 = 180"], ['Add delivery','Both amounts are now rand.',"180 + 25 = 205"], ['Compare with money','The total exceeds R200.',"205 - 200 = 5"])
  ]),
  section(18, finance, 'Financial maths', 'Commission and rentals', 'Calculate a percentage commission and the total price of renting something.',
    'At a fundraiser, a salesperson gets 5% of sales. Nearby a tool hire shop charges R50 upfront plus R30 per day.',
    'Which amount depends on a percentage, and which depends on the number of days?',
    'Commission is a share of sales based on a given percentage. Rental costs often combine a fixed fee with a rate per time unit.',
    'Commission = sales × rate. Rental total = fixed fee + rate × time.',
    'Calculate commission on the amount stated in the question, not automatically on profit.', 'rental', 'Change the days in a R50 + R30/day rental.', [
    worked('Find 5% commission on R800 of sales.', 'R40', ['Convert the rate','5% means 0.05.',"5 \\div  100 = 0.05"], ['Multiply','Take that share of sales.',"800 \\times  0.05 = 40"], ['Label it','This is commission, not all sales.',"R40"]),
    worked('Rent a speaker for 4 days: R50 fixed fee plus R30/day. Find the cost.', 'R170', ['Find daily charges','Multiply rate by duration.',"30 \\times  4 = 120"], ['Add fixed fee','Pay the R50 once.',"120 + 50 = 170"], ['Check','The total includes both parts.',"R170"]),
    worked('A rental charges R50 + R30/day; another charges R80 + R20/day. Which is cheaper for 5 days?', 'Second rental by R20', ['Find first total','Add fixed and daily costs.',"50 + 30 \\times  5 = 200"], ['Find second total','Use its own fee and rate.',"80 + 20 \\times  5 = 180"], ['Compare','The cheaper daily rate wins at five days.',"200 - 180 = 20"])
  ]),
  section(19, finance, 'Financial maths', 'Mixed financial problems', 'Choose the right method, compare options and explain your decision.',
    'Your class has R500 for supplies. One shop offers a discount, while another offers a cheaper price but charges delivery.',
    'Can you choose the best option by looking at only the discount percentage?',
    'First list what you know and what you need. Convert quantities to the same units, calculate each charge in the right order, then compare the final amounts and explain.',
    'Compare like with like: final costs, in the same currency, for the same quantity.',
    'Two successive percentage changes apply to different starting amounts.', 'mixed', 'Compare a R400 item with a discount plus R30 delivery against a R360 all-in price.', [
    worked('An item is R400 with 15% off and R30 delivery. Find the total.', 'R370', ['Find the saving','Calculate 15% of R400.',"400 \\times  0.15 = 60"], ['Subtract','Find the sale price.',"400 - 60 = 340"], ['Add delivery','Include the stated fee.',"340 + 30 = 370"]),
    worked('A R500 item has a 10% discount and then another 10% off the reduced price. Find the final price.', 'R405', ['Apply the first discount','Pay 90% of R500.',"500 \\times  0.90 = 450"], ['Apply the second','Pay 90% of the reduced R450.',"450 \\times  0.90 = 405"], ['Check','Total saving is R95, not R100.',"500 - 405 = 95"]),
    worked('Shop A offers R400 with 20% off plus R30 delivery. Shop B offers R360 including delivery. Which is cheaper and why?', 'Shop A by R10', ['Find A’s sale price','Pay 80% of R400.',"400 \\times  0.80 = 320"], ['Add delivery','Find the final cost.',"320 + 30 = 350"], ['Compare equal totals','Both totals include delivery.',"360 - 350 = 10"])
  ]),
];
// Keep the first batch draft examples and add a reasoning/transfer example.
firstFive[3].examples[0].steps[2].math = 'HCF(6, 9) = 3';
firstFive[3].examples[1].answer = '4 identical fruit bags';
firstFive[3].examples[2].answer = '4 pens per pack';
firstFive[4].examples[1].answer = '36 seconds';
firstFive[4].examples[2].answer = '5 times';
firstFive[0].examples.push(worked('A friend says every rational number is an integer. Find a counterexample.', '1/2 is rational but is not an integer.', ['Think about rational numbers','They can be written as a fraction of integers with a nonzero denominator.',"1/2"], ['Check the other family','One half is not a whole-valued number.',"0.5"], ['Explain','Integers are inside the rational family, but not all rationals are integers.',""]));
firstFive[1].examples.push(worked('A learner says every infinite decimal is irrational. Is that true?', 'No. A repeating decimal can be rational.', ['Think of a fraction','One third has a decimal that never ends.',"1 \\div  3 = 0.333\\ldots "], ['Look for a pattern','The digit 3 repeats forever.',"0.333\\ldots "], ['Give a counterexample','One third is a fraction of integers, so it is rational even though it never stops.',""]));
firstFive[2].examples.push(worked('One learner splits 36 into 4 × 9. Another splits it into 6 × 6. Will their prime factorisations agree?', 'Yes: 2² × 3².', ['Split the first route','Break 4 and 9 into primes.',"4 \\times  9 = 2 \\times  2 \\times  3 \\times  3"], ['Split the second route','Break each 6 into primes.',"6 \\times  6 = 2 \\times  3 \\times  2 \\times  3"], ['Compare','The same primes occur the same number of times.',"2² \\times  3² = 36"]));
firstFive[3].examples.push(worked('You have 24 red and 36 blue beads. A friend suggests 18 identical bracelets with no leftovers. Is that possible?', 'No. The greatest possible number is 12.', ['Check whether 18 divides both','36 divides by 18, but 24 does not.',"24 \\div  18 = 1\\text{ remainder }6"], ['Find the largest shared factor','Use common prime factors.',"24 = 2³ \\times  3; 36 = 2² \\times  3²"], ['Use and check the HCF','12 bracelets use 2 red and 3 blue beads each.',"12 \\times  2 = 24; 12 \\times  3 = 36"]));
firstFive[4].examples.push(worked('Two clubs meet every 6 and 8 days. Someone says they next meet together after 14 days. Explain the mistake.', 'They next meet together after 24 days.', ['Test 14','A meeting together must occur at a multiple of both intervals.',""], ['List the multiples','Look for the first positive shared number.',"6, 12, 18, 24; 8, 16, 24"], ['Explain','Adding intervals does not find the first common multiple.',"\\operatorname{LCM}=24"]));
export const WHOLE_NUMBERS_SECTIONS: readonly PathwaySection[] = [...firstFive, ...additional];
export function wholeNumbersSectionsForSkill(skillCode: string) {
  return WHOLE_NUMBERS_SECTIONS.filter((item) => item.skillCode === skillCode);
}
export function selectWholeNumbersSection(skillCode: string, sectionId: string | null) {
  const available = wholeNumbersSectionsForSkill(skillCode);
  return available.find((item) => item.id === sectionId) ?? available[0];
}
