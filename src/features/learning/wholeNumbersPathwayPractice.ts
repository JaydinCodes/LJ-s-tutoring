export type PracticeQuestion = Readonly<{ prompt: string; solution: string }>;
type GuidedQuestion = PracticeQuestion & { hint: string };
type SectionPractice = {
  guided: GuidedQuestion;
  independent: readonly [PracticeQuestion, PracticeQuestion, PracticeQuestion];
  application: PracticeQuestion;
};

function practice(
  [prompt, hint, solution]: [string, string, string],
  independent: [[string, string], [string, string], [string, string]],
  [application, applicationSolution]: [string, string],
): SectionPractice {
  const [first, second, third] = independent;
  const question = ([prompt, solution]: [string, string]) => ({ prompt, solution });
  return {
    guided: { prompt, hint, solution },
    independent: [question(first), question(second), question(third)],
    application: { prompt: application, solution: applicationSolution },
  };
}

// Draft self-checks. These questions have never been used as assessment items.
export const wholeNumbersPathwayPractice: Readonly<Record<string, SectionPractice>> = {
  'T1-WN-01': practice(
    ['Give the smallest number family containing −8.', 'Start with counting numbers. Which family first includes numbers below zero?', 'Integers. −8 is also rational and real.'],
    [['Give the smallest family containing 14.', 'Natural numbers. 14 is a positive counting number.'],
      ['Give the smallest family containing zero.', 'Whole numbers. Here, natural numbers start at 1.'],
      ['Give every family containing 0.6.', 'Rational and real. It equals 3/5, which is between two integers.']],
    ['A Cape Town pool records 0.5 m above a marker and 0.5 m below it. Classify both signed readings. Does the sign tell you whether a number is an integer?', 'The readings are 0.5 and −0.5. Both are rational and real. The sign tells you the direction from the marker. Neither reading is an integer because both include half a unit.'],
  ),
  'T1-WN-02': practice(
    ['Is \\(\\sqrt{36}\\) rational?', 'Check whether 36 is a perfect square.', 'Yes. \\(\\sqrt{36}=6=\\frac{6}{1}\\).'],
    [['Write 0.375 as a simplified fraction.', '\\(0.375=\\frac{375}{1000}=\\frac{3}{8}\\).'],
      ['Classify \\(\\sqrt{14}\\) as rational or irrational.', 'Irrational. 14 is a positive integer between two consecutive perfect squares, 9 and 16.'],
      ['Classify \\(0.\\overline{27}\\).', 'Rational. The block 27 repeats, and the decimal equals \\(\\frac{27}{99}=\\frac{3}{11}\\).']],
    ['A calculator shows 1.4142 after rounding \\(\\sqrt{2}\\). A friend says this proves it is rational. Which of the two values can you write exactly as a fraction, and why?', 'The display value is exactly \\(\\frac{7071}{5000}\\). The exact root is irrational. Rounding replaces its non-repeating decimal with a terminating one.'],
  ),
  'T1-WN-03': practice(
    ['Write 54 as a product of primes.', 'Begin with 2 × 27. Split 27 until all factors are prime.', '\\(54=2\\times3^3\\).'],
    [['Find the prime factorisation of 40.', '\\(40=2^3\\times5\\).'],
      ['Find the prime factorisation of 63.', '\\(63=3^2\\times7\\).'],
      ['Find the prime factorisation of 126.', '\\(126=2\\times3^2\\times7\\).']],
    ['Two learners start their factor trees for 90 with 9 × 10 and 6 × 15. Finish both trees and explain what you notice.', 'The first gives \\((3\\times3)(2\\times5)\\). The second gives \\((2\\times3)(3\\times5)\\). Both have the same prime factors with the same counts.'],
  ),
  'T1-WN-04': practice(
    ['Find the HCF of 20 and 30 using prime factors.', 'Compare \\(20=2^2\\times5\\) and \\(30=2\\times3\\times5\\). What power of each factor is shared?', '\\(2\\times5=10\\). Both numbers divide by 10.'],
    [['Find the HCF of 27 and 36.', '9. Both contain two factors of 3.'],
      ['Find the HCF of 25 and 36.', '1. They share no prime factors.'],
      ['Find the HCF of 42, 56 and 70.', '14. All three share 2 and 7.']],
    ['A school in Langa has 84 oranges and 60 bananas. What is the greatest number of identical snack packs it can make with no leftovers? What goes in each?', 'The HCF is 12. Put 7 oranges and 5 bananas in each pack. Every possible pack count must divide both quantities.'],
  ),
  'T1-WN-05': practice(
    ['Find the LCM of 15 and 20 using prime factors.', 'Take the largest power of every prime that appears in either number.', '\\(2^2\\times3\\times5=60\\).'],
    [['Find the LCM of 6 and 14.', '42. It is the first positive multiple shared by 6 and 14.'],
      ['Find the LCM of 9 and 27.', '27. The larger number is already a multiple of the smaller one.'],
      ['Find the LCM of 8, 12 and 18.', '\\(2^3\\times3^2=72\\).']],
    ['On a model timetable, buses leave a terminal every 16 and 24 minutes. They both leave at 07:10. A learner says they next meet at 07:18 because the HCF is 8. Correct the timetable and explain the error.', 'They next leave together at 07:58. 48 is the LCM. The time since 07:10 must be a multiple of each interval, and 8 is a factor of both.'],
  ),
  'T1-WN-06': practice(
    ['Mix juice and water in a ratio of 3:5. How much water goes with 9 cups of juice?', 'Find the factor that takes 3 to 9. Apply it to the water as well.', '15 cups of water. Both parts are multiplied by 3.'],
    [['Simplify 21:28.', '3:4. Divide both parts by 7.'],
      ['Share R280 in the ratio 3:4.', 'R120 and R160. Seven parts means R40 per part.'],
      ['Red and blue beads are in the ratio 4:7. There are 28 blue beads. How many beads are there altogether?', '44. The scale factor is 4, giving 16 red and 28 blue.']],
    ['A food stall mixes 4 L of concentrate with 6 L of water, then adds 2 L of water by mistake. How much concentrate must it add to restore the original taste?', 'Add \\(\\frac{4}{3}\\) L. The simplified ratio is 2:3, so 8 L of water needs \\(\\frac{2}{3}\\times8=\\frac{16}{3}\\) L of concentrate.'],
  ),
  'T1-WN-07': practice(
    ['A taxi fare of R96 is shared equally by 6 passengers. What is the cost per passenger?', 'Which operation gives the amount for one passenger?', 'R16 per passenger. \\(96\\div6=16\\).'],
    [['A cyclist rides 36 km in 2 hours. Find the average speed.', '18 km/h. Divide kilometres by hours.'],
      ['Compare 4 rolls for R22 and 6 rolls for R30. Which costs less per roll?', 'The six-pack at R5 per roll. The four-pack costs R5.50 per roll.'],
      ['A tap fills 18 L in 90 seconds. How many litres per minute is that?', '12 L/min. First convert 90 seconds to 1.5 minutes.']],
    ['A club needs exactly 18 identical notebooks. Packs of 4 cost R36 and packs of 6 cost R60. What is the cheapest combination, and why is the smaller unit price alone insufficient?', 'Buy three packs of 4 and one pack of 6 for R168. Only packs of 4 cannot make exactly 18. The other exact option is three packs of 6 for R180.'],
  ),
  'T1-WN-08': practice(
    ['If 3 tickets cost R84 at a constant price, how much do 7 cost?', 'Find the price of one ticket, then use it for seven.', 'R196. One ticket costs R28.'],
    [['Complete \\(y=5x\\) for \\(x=0,2,6\\).', 'The outputs are 0, 10 and 30.'],
      ['At constant speed, a boat travels 18 km in 3 hours. How far in 5 hours?', '30 km. It travels 6 km each hour.'],
      ['Do the pairs (2, 8), (3, 12) and (5, 21) show direct proportion?', 'No. The first two ratios are 4, but \\(21/5=4.2\\).']],
    ['Two print shops charge R2 a page, but one also charges an R8 setup fee. How could you use 4 and 8 pages to tell which total is directly proportional?', 'At the first shop the total doubles from R8 to R16. At the shop with setup, the total goes from R16 to R24. Doubling pages must double the total in a direct proportion.'],
  ),
  'T1-WN-09': practice(
    ['Five volunteers take 12 hours to finish a fixed job. How long for 10 volunteers at the same rate?', 'Keep worker-hours fixed. What happens to the time when the team doubles?', '6 hours. The job requires 60 worker-hours.'],
    [['Complete \\(xy=48\\) for \\(x=3,6,12\\).', 'The outputs are 16, 8 and 4.'],
      ['A car covers 120 km in 2 hours. At 80 km/h, how long is the same trip?', '1.5 hours under the same constant-speed assumptions.'],
      ['Do (3, 8), (4, 6) and (8, 4) show inverse proportion?', 'No. The products are 24, 24 and 32.']],
    ['A beach clean-up took 8 learners 3 hours. The organiser expects 12 learners to finish in 2 hours. Give the calculation and one assumption that could fail.', 'The calculation holds 24 learner-hours fixed, giving \\(24\\div12=2\\) hours. It assumes equal work rates with no bottleneck, such as sharing too few tools.'],
  ),
  'T1-WN-10': practice(
    ['Write 0.08 as a percentage and find it of R350.', 'A percentage counts hundredths. Use the decimal as the multiplier for R350.', '8%. \\(0.08\\times350=28\\), so the amount is R28.'],
    [['Write 7.5% as a decimal fraction.', '0.075. Divide by 100.'],
      ['The price rises from R80 to R92. Find the percentage increase.', '15%. Divide the R12 increase by R80.'],
      ['A club meets 45 out of 60 targets. What percentage did it meet?', '75%. \\(\\frac{45}{60}=0.75\\).']],
    ['A R200 price drops by 20%, then rises by 20%. Does it return to R200? Explain using the bases.', 'It ends at R192. The first change subtracts R40 from R200, and the second adds R32 to R160. The percentages refer to different starting prices.'],
  ),
  'T1-WN-11': practice(
    ['A bag marked R450 is 20% off. What do you pay?', 'What percentage remains after taking away 20%?', 'R360. Multiply by 0.80.'],
    [['Calculate the price of R240 plus 15% VAT for this example.', 'R276. VAT is R36.'],
      ['A price of R345 includes 15% VAT. Find the price before VAT.', 'R300. Divide R345 by 1.15.'],
      ['A R500 price before VAT is discounted by 10%, then 15% VAT is added. Find the total.', 'R517.50. The discounted base is R450.']],
    ['Two tills start with R800 before VAT. One applies 25% off then adds 15% VAT. The other adds 15% VAT then takes 25% off the full VAT-inclusive price. Do they charge the same, assuming no rounding until the end?', 'Yes, R690. Both multiply the same starting price by 0.75 and 1.15. If a discount applied only to a separate fee or amount, the bases could differ.'],
  ),
  'T1-WN-12': practice(
    ['At a school market, a planter costs R80 to make and sells for R100. Find the profit percentage.', 'Find the profit, then use cost price as the base.', '25%. The R20 profit is one quarter of R80.'],
    [['Cost is R240 and sale price is R210. Find the loss.', 'R30. The sale price is R30 below cost.'],
      ['Find the loss percentage when an item costing R80 sells for R68.', '15%. Divide the R12 loss by R80.'],
      ['Find the selling price for a 12% profit on R250.', 'R280. Add R30 to the cost.']],
    ['A stall spends R300 making 20 keyrings and pays a R60 stall fee. It sells all 20 at R20 each. Compare the profit percentages with and without the fee. Which better describes the actual outcome?', 'Without the fee it is \\(\\frac{100}{300}\\times100\\approx33.3\\%\\). With the fee it is \\(\\frac{40}{360}\\times100\\approx11.1\\%\\). The second includes all stated costs.'],
  ),
  'T1-WN-13': practice(
    ['A class starts with R240, receives R150 and pays R85. What balance remains?', 'Add money received and subtract money paid.', 'R305. \\(240+150-85=305\\).'],
    [['Income is R800 and planned costs total R740. Find the surplus.', 'R60.'],
      ['A budget allows R350 for food, but the bill is R382. How much over budget is it?', 'R32. Compare the actual cost with the planned cost.'],
      ['An account opening balance is R500. It ends at R380 after receiving R120 and making one payment. Find the payment.', 'R240. The available balance before payment was R620.']],
    ['A class has R600. Transport costs R460 today, and snacks cost R180. A R100 contribution arrives tomorrow. Can the class pay both bills today? What could go wrong if it uses only the final budget total?', 'It is R40 short today. Tomorrow’s contribution would leave R60 after both costs, but the opening cash cannot cover both bills before that contribution is received.'],
  ),
  'T1-WN-14': practice(
    ['Find the simple interest on R600 at 5% per year for 3 years.', 'Calculate one year of interest on the original R600 and multiply by three.', 'R90. \\(600\\times0.05\\times3=90\\).'],
    [['Find the total on R900 at 8% simple interest for 2 years.', 'R1 044. The interest is R144.'],
      ['Find the annual simple rate if R750 earns R90 in 2 years.', '6%. The R45 per year is 6% of R750.'],
      ['How long does R500 take to earn R100 at 5% simple interest per year?', '4 years. It earns R25 each year.']],
    ['A shop offers R1 200 borrowed for 6 months at 10% annual simple interest or a flat R80 interest charge. Which costs less if both have the same fee?', 'The annual-rate offer costs R60 in interest. Six months is half a year. It is R20 cheaper than the flat charge.'],
  ),
  'T1-WN-15': practice(
    ['Grow R800 at 5% compounded annually for two years. Find each year-end balance.', 'After year one, use the new balance as the base for the next 5%.', 'Year one: R840. Year two: R882. The interest is R40 and then R42.'],
    [['Find the balance after 2 years on R300 at 10% compounded annually.', 'R363. Multiply by 1.10 twice.'],
      ['Find the interest on R2 000 at 4% compounded annually for two years.', 'R163.20. The balance is R2 163.20.'],
      ['Find the balance after three years on R500 at 8%, using repeated growth.', 'R629.86, rounded at the end. The balances before the final rounding are R540, R583.20 and R629.856.']],
    ['Two savings plans start with R1 000. Plan A pays 12% once at year end. Plan B adds 6% after each half-year. Which pays more after a year, and where does the difference come from?', 'Plan B pays R3.60 more. Its R1 123.60 includes 6% interest on the first R60 of interest. Plan A ends at R1 120.'],
  ),
  'T1-WN-16': practice(
    ['A bicycle deal requires R300 now and 10 payments of R125. Find the total paid.', 'Multiply the monthly charge by the number of payments. Add the deposit once.', 'R1 550. \\(300+10\\times125=1550\\).'],
    [['A loan pays out R1 000 and requires four repayments of R280. Find the extra cost above the amount borrowed.', 'R120. The total repaid is R1 120.'],
      ['A R1 500 item requires a 20% deposit. How much is the deposit?', 'R300. Calculate one fifth of R1 500.'],
      ['A R2 100 cash item costs R400 plus 12 payments of R160 on hire purchase. Find the extra cost.', 'R220. The hire-purchase total is R2 320.']],
    ['A R1 500 fridge can be paid for with R450 now and 10 payments of R120, or R200 now and 12 payments of R130. Which is cheaper overall, and which could work if only R250 is available today?', 'The first costs R1 650 and the second R1 760. The second deposit fits today’s budget. Monthly affordability and total cost answer different questions.'],
  ),
  'T1-WN-17': practice(
    ['At an example exchange rate of R19 per US$1, how many rand buy US$8?', 'Each dollar costs 19 rand. Count eight lots of that amount.', 'R152. \\(8\\times19=152\\).'],
    [['At R20 per euro, convert 12 euros to rand.', 'R240. Multiply 12 by 20 rand per euro.'],
      ['At R18 per US$1, convert R450 to dollars.', 'US$25. Divide 450 by 18 rand per dollar.'],
      ['Convert 15 euros at R21 per euro, then add a R25 fee.', 'R340. The converted amount is R315.']],
    ['Which desk gives a better deal on exactly 40 euros? Desk A charges R19.80 per euro plus R35. Desk B charges R20.50 with no fee. Could the answer change if you bought 100 euros?', 'At 40 euros, A costs R827 and B costs R820, so B is cheaper. At 100 euros, A costs R2 015 and B costs R2 050, so A is cheaper. Compare the complete costs for the amount being exchanged.'],
  ),
  'T1-WN-18': practice(
    ['A salesperson earns 6% of R4 500 in sales. What is the commission?', 'Convert 6% to a decimal and multiply by the sales total.', 'R270. \\(0.06\\times4500=270\\).'],
    [['Find total pay if base pay is R600 and commission is 5% of R3 000.', 'R750. Commission adds R150.'],
      ['Find the rental cost for 4 days at R75 a day plus a R50 booking fee.', 'R350. \\(4\\times75+50=350\\).'],
      ['A rental costs R260 plus a refundable R200 deposit. Find the upfront payment and final cost after a full refund.', 'R460 upfront and R260 after the refund.']],
    ['Rental A costs R90 a day plus a R100 fee. Rental B costs R110 a day and has no fee. Both take the same refundable deposit. For how many whole rental days is A cheaper?', 'A is cheaper for 6 days or more. At 5 days the R20 daily saving exactly covers the R100 fee. The equal refundable deposit does not change the comparison.'],
  ),
  'T1-WN-19': practice(
    ['A library has R500. A R480 printer is discounted by 15%, and delivery is R55. Will the library stay within budget?', 'Apply the percentage to the printer price before adding delivery.', 'Yes. The printer costs R408 after the discount, and R463 with delivery, leaving R37.'],
    [['A shirt costs R250 before 15% VAT. Delivery is R35 including all tax. Find the total.', 'R322.50. \\(250\\times1.15+35=322.50\\).'],
      ['A club budgeted R900. It earns R120 commission and spends R1 010. How much remains?', 'R10. Income and starting funds total R1 020.'],
      ['A game costs US$20 at R18.50 per dollar. A local seller charges R395. The overseas seller charges R35 delivery. Compare the totals.', 'The overseas total is R405. The local seller is R10 cheaper.']],
    ['Your Cape Town school club has R2 000 now and needs a projector next year. The cash price today is R1 850 plus R180 delivery. Next year the same total rises by 4%, and the saved R2 000 earns 5% simple interest. Can the club afford either option without extra funds?', 'Today the club is R30 short. Next year it would have R2 100, and the total would be R2 111.20, leaving it R11.20 short. The price and savings grow from different starting amounts.'],
  ),
};
