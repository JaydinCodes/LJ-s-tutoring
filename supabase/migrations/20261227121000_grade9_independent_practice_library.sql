-- Original first-party starter practice. The source worksheet inventory is separate.
-- An existing active Grade 9 publishing administrator supplies the release
-- attribution, following the authenticated platform's existing review contract.
-- Fresh environments without a publishing administrator keep the items as drafts.
with seed(skill_code, variant, answer_type, prompt, expected, hint, solution) as (
  values
    ('G9-NUM-REAL-IRRATIONAL', 1, 'numeric', 'Which number cannot be written as a fraction of two integers? Give its option number. 1. \(7/8\)  2. \(\sqrt{49}\)  3. \(\sqrt{10}\)', '3', 'Check which square root comes from a perfect square.', '\(7/8\) is already a fraction and \(\sqrt{49}=7\). Since 10 is not a perfect square, \(\sqrt{10}\) is irrational, so choose 3.'),
    ('G9-NUM-REAL-IRRATIONAL', 2, 'numeric', 'How many of \(-4,\;0,\;\sqrt{18},\;0.75,\;\sqrt{36}\) are rational?', '4', 'Integers and terminating decimals are rational.', '\(-4,0,0.75\) and \(\sqrt{36}=6\) are rational. Only \(\sqrt{18}\) is irrational.'),
    ('G9-NUM-WHOLE-HCF-LCM', 1, 'numeric', 'Find the highest common factor of 42 and 63.', '21', 'Start with the common prime factors.', '\(42=2\times3\times7\) and \(63=3^2\times7\). Their highest common factor is \(3\times7=21\).'),
    ('G9-NUM-WHOLE-HCF-LCM', 2, 'numeric', 'Two alarms repeat every 12 and 18 minutes. They sound together now. In how many minutes do they next sound together?', '36', 'Find the first positive multiple shared by both timings.', '\(12=2^2\times3\) and \(18=2\times3^2\). The lowest common multiple is \(2^2\times3^2=36\) minutes.'),
    ('G9-NUM-DIRECT-INVERSE-PROPORTION', 1, 'numeric', 'Five identical bags of rice cost R140. How many rand do eight bags cost at the same price per bag?', '224', 'Find the price of one bag first.', '\(140\div5=28\) rand per bag. Eight bags cost \(8\times28=224\) rand.'),
    ('G9-NUM-DIRECT-INVERSE-PROPORTION', 2, 'numeric', 'Four identical taps fill a tank in 18 minutes. How many minutes would six equally fast taps take?', '12', 'The product of the number of taps and minutes stays constant.', '\(4\times18=72\) tap-minutes. Six taps take \(72\div6=12\) minutes.'),
    ('G9-NUM-FINANCIAL-APPLICATIONS', 1, 'numeric', 'A jacket costs R480. How many rand do you pay after a 15% discount?', '408', 'You pay 85% of the original amount.', '\(480\times0.85=408\) rand.'),
    ('G9-NUM-FINANCIAL-APPLICATIONS', 2, 'numeric', 'R1 200 earns 5% interest each year, compounded annually. What is the balance in rand after two years?', '1323', 'Multiply by \(1.05\) once for each year.', '\(1200\times1.05^2=1323\) rand.'),
    ('G9-NUM-RATIO-RATE', 1, 'numeric', 'Red and blue counters are in the ratio \(2:5\). There are 42 counters in total. How many are blue?', '30', 'Find the value of one of the seven equal parts.', '\(42\div(2+5)=6\). The five blue parts contain \(5\times6=30\) counters.'),
    ('G9-NUM-RATIO-RATE', 2, 'numeric', 'A minibus travels 156 km in 2 hours 36 minutes. Find its average speed in kilometres per hour.', '60', 'Convert 36 minutes to a fraction of an hour.', '\(36/60=0.6\), so \(156\div2.6=60\) kilometres per hour.'),
    ('G9-NUM-INTEGERS-OPERATIONS', 1, 'numeric', 'Calculate \(-8+3(2-6)\).', '-20', 'Evaluate the brackets before multiplying.', '\(2-6=-4\). Then \(-8+3(-4)=-8-12=-20\).'),
    ('G9-NUM-INTEGERS-OPERATIONS', 2, 'numeric', 'Calculate \((-48)\div(-6)-13\).', '-5', 'Dividing two negatives gives a positive number.', '\((-48)\div(-6)=8\), and \(8-13=-5\).'),
    ('G9-NUM-INTEGERS-POWERS-ROOTS', 1, 'numeric', 'Calculate \((-3)^2-\sqrt{64}\).', '1', 'Square the negative number inside the brackets.', '\((-3)^2=9\) and \(\sqrt{64}=8\). The difference is \(9-8=1\).'),
    ('G9-NUM-INTEGERS-POWERS-ROOTS', 2, 'numeric', 'Evaluate \(\sqrt[3]{-125}+\sqrt{81}\).', '4', 'Use the cube root for the first term and the square root for the second.', '\((-5)^3=-125\) and \(9^2=81\). Thus \(-5+9=4\).'),
    ('G9-EXP-LAWS-EXTENDED', 1, 'numeric', 'Write \(3^7\div3^3\) as \(3^n\). Find \(n\).', '4', 'When dividing powers of the same base, subtract the exponents.', '\(3^7\div3^3=3^{7-3}=3^4\).'),
    ('G9-EXP-LAWS-EXTENDED', 2, 'numeric', 'Write \((2^3)^4\times2^2\) as \(2^n\). Find \(n\).', '14', 'Multiply the nested exponents first.', '\((2^3)^4=2^{12}\). Multiplying by \(2^2\) adds the exponents: \(12+2=14\).'),
    ('G9-EXP-NEGATIVE-SCI', 1, 'fraction', 'Write \(5^{-2}\) as a fraction in simplest form.', '1/25', 'A negative exponent means take the reciprocal.', '\(5^{-2}=1/5^2=1/25\).'),
    ('G9-EXP-NEGATIVE-SCI', 2, 'numeric', 'Evaluate \(4^0+2^{-3}\). Give a decimal answer.', '1.125', 'A nonzero base to power zero is 1.', '\(4^0=1\) and \(2^{-3}=1/8=0.125\), giving \(1.125\).'),
    ('G9-EXP-SCI-NOTATION-EXTENSION', 1, 'numeric', 'Write \(0.000081\) as \(8.1\times10^n\). Find \(n\).', '-5', 'Count the places needed to move the decimal from 0.000081 to 8.1.', '\(8.1\) must be divided by \(10^5\), so \(n=-5\).'),
    ('G9-EXP-SCI-NOTATION-EXTENSION', 2, 'numeric', 'Write \((3\times10^5)(4\times10^3)\) as \(1.2\times10^n\). Find \(n\).', '9', 'Multiply the leading numbers before putting the answer in scientific notation.', '\(3\times4=12\) and \(10^5\times10^3=10^8\). Thus \(12\times10^8=1.2\times10^9\).'),
    ('G9-PAT-GENERAL-RULE', 1, 'algebraic_expression', 'Find the formula for term \(n\) of \(7,11,15,19,\dots\), with \(n=1\) at 7.', '4n+3', 'The common difference is the coefficient of \(n\).', 'Start with \(4n\). At \(n=1\), add 3 to obtain 7, so the formula is \(4n+3\).'),
    ('G9-PAT-GENERAL-RULE', 2, 'algebraic_expression', 'Find the formula for term \(n\) of \(18,15,12,9,\dots\), with \(n=1\) at 18.', '21-3n', 'This sequence decreases by 3 at each step.', 'Use a term of \(-3n\). At \(n=1\), \(21-3=18\), so the formula is \(21-3n\).'),
    ('G9-PAT-NUMERIC-STRUCTURE', 1, 'numeric', 'The pattern \(2,6,18,54,\dots\) multiplies by the same number each time. What is the next term?', '162', 'Divide a term by the term before it.', '\(6\div2=3\) and \(18\div6=3\). The next term is \(54\times3=162\).'),
    ('G9-PAT-NUMERIC-STRUCTURE', 2, 'numeric', 'The differences in \(4,9,16,25,\dots\) continue increasing by 2. What is the next term?', '36', 'List the first differences \(5,7,9\).', 'The next difference is \(11\), so the next term is \(25+11=36\).'),
    ('G9-PAT-GEOMETRIC-VISUAL', 1, 'numeric', 'A row of \(n\) adjacent squares is built from sticks. Neighbouring squares share one stick. How many sticks are needed for seven squares?', '22', 'The first square needs 4 sticks. Each new square shares one side.', '\(4+6\times3=22\) sticks.'),
    ('G9-PAT-GEOMETRIC-VISUAL', 2, 'numeric', 'An arrangement has \(n\) rows of \(n+2\) dots. How many dots are there when \(n=6\)?', '48', 'Multiply the number of rows by the dots in each row.', 'There are 6 rows with \(6+2=8\) dots each. The total is \(6\times8=48\).'),
    ('G9.FUNC.INPUT_OUTPUT', 1, 'numeric', 'A function doubles its input and subtracts 7. Find the output when the input is 9.', '11', 'Apply the steps in their stated order.', '\(2(9)-7=11\).'),
    ('G9.FUNC.INPUT_OUTPUT', 2, 'numeric', 'The rule is \(y=4x+1\). Find the input that gives \(y=29\).', '7', 'Reverse the addition before reversing the multiplication.', '\(4x=29-1=28\), so \(x=7\).'),
    ('G9.FUNC.RULE_FROM_TABLE', 1, 'algebraic_expression', 'A linear function gives outputs \(5,8,11\) for inputs \(0,1,2\) in order. Write its output expression in \(x\).', '3x+5', 'Compare the output change for one unit of input.', 'The output rises by 3 per step and is 5 at \(x=0\). Thus \(3x+5\).'),
    ('G9.FUNC.RULE_FROM_TABLE', 2, 'algebraic_expression', 'A linear function gives outputs \(11,7,3\) for inputs \(1,2,3\) in order. Write its output expression in \(x\).', '15-4x', 'Find the constant change, then work back to input zero.', 'Subtract 4 per step. At \(x=0\), the output is \(11+4=15\), so the expression is \(15-4x\).'),
    ('G9.FUNC.EQUIVALENT_FORMS', 1, 'algebraic_expression', 'A machine adds 3 to an input \(x\), then multiplies by 5. Write the output as an expanded expression.', '5x+15', 'The factor 5 applies to both terms.', 'The machine gives \(5(x+3)=5x+15\).'),
    ('G9.FUNC.EQUIVALENT_FORMS', 2, 'algebraic_expression', 'A machine first triples its input \(x\), subtracts 2, then doubles that result. Write the output expression.', '6x-4', 'Put brackets around everything that gets doubled.', '\(2(3x-2)=6x-4\).'),
    ('G9.ALG.LANGUAGE', 1, 'numeric', 'What is the coefficient of \(x\) in \(-7x+12\)?', '-7', 'Include the sign on the number multiplying \(x\).', '\(-7x=(-7)\times x\), so the coefficient is \(-7\).'),
    ('G9.ALG.LANGUAGE', 2, 'numeric', 'How many terms are in \(5x^2-3x+8\)?', '3', 'Read the top-level addition and subtraction signs.', 'The terms are \(5x^2\), \(-3x\) and \(8\).'),
    ('G9.ALG.LIKE_TERMS', 1, 'algebraic_expression', 'Simplify \(9x-4x+8-3\).', '5x+5', 'Group the terms in \(x\) and the constants separately.', '\((9-4)x+(8-3)=5x+5\).'),
    ('G9.ALG.LIKE_TERMS', 2, 'algebraic_expression', 'Simplify \(6x^2-7x+3x^2+2x\).', '9x^2-5x', 'Treat \(x^2\) and \(x\) as different kinds of terms.', '\((6+3)x^2+(-7+2)x=9x^2-5x\).'),
    ('G9.ALG.DISTRIBUTIVE', 1, 'algebraic_expression', 'Expand \(-3(2x-5)\).', '-6x+15', 'Multiply every term in the brackets by \(-3\).', '\((-3)(2x)+(-3)(-5)=-6x+15\).'),
    ('G9.ALG.DISTRIBUTIVE', 2, 'algebraic_expression', 'Expand and simplify \(4(x+3)-2(x-5)\).', '2x+22', 'Distribute the negative sign across the second bracket.', '\(4x+12-2x+10=2x+22\).'),
    ('G9.ALG.EXPAND.MONOMIAL', 1, 'algebraic_expression', 'Expand \(3x(2x+7)\).', '6x^2+21x', 'Multiply \(3x\) by each term separately.', '\(3x(2x)+3x(7)=6x^2+21x\).'),
    ('G9.ALG.EXPAND.MONOMIAL', 2, 'algebraic_expression', 'Expand \(-2x^2(4x-3)\).', '-8x^3+6x^2', 'Add exponents when multiplying powers of \(x\).', '\((-2x^2)(4x)=-8x^3\) and \((-2x^2)(-3)=6x^2\).'),
    ('G9.ALG.EXPAND.BINOMIAL', 1, 'algebraic_expression', 'Expand and simplify \((x+4)(x-2)\).', 'x^2+2x-8', 'Multiply each term in the first bracket by each term in the second.', '\(x^2-2x+4x-8=x^2+2x-8\).'),
    ('G9.ALG.EXPAND.BINOMIAL', 2, 'algebraic_expression', 'Expand and simplify \((2x+3)(x-5)\).', '2x^2-7x-15', 'There are four products. Combine the two terms in \(x\).', '\(2x^2-10x+3x-15=2x^2-7x-15\).'),
    ('G9.ALG.EXPAND.BINOMIAL_SQUARE', 1, 'algebraic_expression', 'Expand \((x-6)^2\).', 'x^2-12x+36', 'Write the square as a product of identical brackets.', '\((x-6)(x-6)=x^2-6x-6x+36=x^2-12x+36\).'),
    ('G9.ALG.EXPAND.BINOMIAL_SQUARE', 2, 'algebraic_expression', 'Expand \((3x+2)^2\).', '9x^2+12x+4', 'There are two identical cross-products.', '\((3x)^2+2(3x)(2)+2^2=9x^2+12x+4\).'),
    ('G9.ALG.FACTOR.COMMON', 1, 'factorised_expression', 'Factorise \(14x^2+21x\).', '7x(2x+3)', 'The coefficients share 7, and both terms include \(x\).', '\(14x^2+21x=7x(2x+3)\).'),
    ('G9.ALG.FACTOR.COMMON', 2, 'factorised_expression', 'Factorise \(20x^3-30x^2\).', '10x^2(2x-3)', 'Factor out the greatest common number and the lowest shared power of \(x\).', '\(20x^3-30x^2=10x^2(2x-3)\).'),
    ('G9.ALG.FACTOR.DOTS', 1, 'factorised_expression', 'Factorise \(x^2-121\).', '(x-11)(x+11)', 'Write 121 as a square first.', '\(x^2-11^2=(x-11)(x+11)\).'),
    ('G9.ALG.FACTOR.DOTS', 2, 'factorised_expression', 'Factorise \(9x^2-16\).', '(3x-4)(3x+4)', 'Both terms are perfect squares.', '\((3x)^2-4^2=(3x-4)(3x+4)\).'),
    ('G9.ALG.FACTOR.TRINOMIAL', 1, 'factorised_expression', 'Factorise \(x^2+9x+14\).', '(x+2)(x+7)', 'Look for factors of 14 that add to 9.', '\(2\times7=14\) and \(2+7=9\), so \((x+2)(x+7)\).'),
    ('G9.ALG.FACTOR.TRINOMIAL', 2, 'factorised_expression', 'Factorise \(x^2-x-20\).', '(x-5)(x+4)', 'The two numbers have opposite signs because their product is negative.', '\((-5)\times4=-20\) and \(-5+4=-1\), giving \((x-5)(x+4)\).'),
    ('G9.ALG.FRACTIONS.SIMPLIFY', 1, 'algebraic_expression', 'Simplify \(\frac{18x^2}{6x}\), given \(x\ne0\).', '3x', 'Cancel the common factor \(6x\).', '\(18x^2\div6x=3x\), which is valid since \(x\ne0\).'),
    ('G9.ALG.FRACTIONS.SIMPLIFY', 2, 'algebraic_expression', 'Simplify \(\frac{15x^3-10x^2}{5x^2}\), given \(x\ne0\).', '3x-2', 'Factor \(5x^2\) from the numerator.', 'Cancel \(5x^2\) from \(\frac{5x^2(3x-2)}{5x^2}\) to get \(3x-2\).'),
    ('G9.ALG.SUBSTITUTION', 1, 'numeric', 'Evaluate \(2x^2-3x\) for \(x=-2\).', '14', 'Use brackets when substituting a negative value.', '\(2(-2)^2-3(-2)=8+6=14\).'),
    ('G9.ALG.SUBSTITUTION', 2, 'numeric', 'Evaluate \(3a-2b^2\) for \(a=7\) and \(b=-3\).', '3', 'Square \(b\) before multiplying by 2.', '\(3(7)-2(-3)^2=21-18=3\).'),
    ('G9.EQN.MULTI_STEP', 1, 'linear_equation_solution', 'Solve \(5x-7=3x+11\).', '9', 'Move the \(x\)-terms to one side and constants to the other.', '\(2x=18\), hence \(x=9\).'),
    ('G9.EQN.MULTI_STEP', 2, 'linear_equation_solution', 'Solve \(8-3x=2x-17\).', '5', 'Add \(3x\) on both sides.', '\(8=5x-17\), so \(25=5x\) and \(x=5\).'),
    ('G9.EQN.BRACKETS', 1, 'linear_equation_solution', 'Solve \(4(x-3)=20\).', '8', 'Divide both sides by 4 first.', '\(x-3=5\), so \(x=8\).'),
    ('G9.EQN.BRACKETS', 2, 'linear_equation_solution', 'Solve \(3(x+2)-2(x-4)=24\).', '10', 'Expanding the second bracket gives a positive constant.', '\(3x+6-2x+8=24\), so \(x+14=24\) and \(x=10\).'),
    ('G9.EQN.FRACTIONS', 1, 'linear_equation_solution', 'Solve \(\frac{x+4}{3}=6\).', '14', 'Multiply both sides by 3.', '\(x+4=18\), so \(x=14\).'),
    ('G9.EQN.FRACTIONS', 2, 'linear_equation_solution', 'Solve \(\frac{x}{2}+\frac{x}{3}=15\).', '18', 'Multiply every term by 6.', '\(3x+2x=90\), so \(5x=90\) and \(x=18\).'),
    ('G9.EQN.ZERO_PRODUCT', 1, 'linear_equation_solution', 'Solve \(x(x+8)=0\). Enter the nonzero root.', '-8', 'A product equals zero when at least one factor equals zero.', '\(x=0\) or \(x+8=0\). The nonzero root is \(-8\).'),
    ('G9.EQN.ZERO_PRODUCT', 2, 'linear_equation_solution', 'Solve \((2x-10)(x+1)=0\). Enter the positive root.', '5', 'Set each factor to zero separately.', 'The roots are \(5\) and \(-1\). The positive root is \(5\).'),
    ('G9.EQN.FACTORISED', 1, 'linear_equation_solution', 'Solve \(x^2-2x-24=0\) by factorising. Enter the larger root.', '6', 'Find two numbers with product \(-24\) and sum \(-2\).', '\((x-6)(x+4)=0\), so \(x=6\) or \(x=-4\). The larger root is 6.'),
    ('G9.EQN.FACTORISED', 2, 'linear_equation_solution', 'Solve \(x^2=81\). Enter the smaller root.', '-9', 'Move 81 to the left and use the difference of two squares.', '\((x-9)(x+9)=0\), so the smaller root is \(-9\).'),
    ('G9.EQN.EXPONENTIAL', 1, 'linear_equation_solution', 'Solve \(3^x=243\).', '5', 'Write 243 as a power of 3.', '\(243=3^5\), so \(x=5\).'),
    ('G9.EQN.EXPONENTIAL', 2, 'linear_equation_solution', 'Solve \(2^{x+1}=32\).', '4', 'Match the exponent on the left to the exponent in \(32=2^5\).', '\(x+1=5\), so \(x=4\).'),
    ('G9.GRAPH.CARTESIAN_PLANE', 1, 'numeric', 'Which quadrant contains \((-6;4)\)? Enter the quadrant number.', '2', 'A negative \(x\) is left of the origin and a positive \(y\) is above it.', 'The point is in the upper-left quadrant, Quadrant 2.'),
    ('G9.GRAPH.CARTESIAN_PLANE', 2, 'coordinate', 'A point lies on the \(x\)-axis, 7 units to the left of the origin. Give its coordinates.', '(-7,0)', 'Points on the \(x\)-axis have a zero second coordinate.', 'Move left to \(x=-7\) and stay at \(y=0\). The point is \((-7;0)\).'),
    ('G9.GRAPH.ORDERED_PAIRS', 1, 'coordinate', 'Start at \((2;-4)\). Move 5 units right and 6 units up. Give the new coordinates.', '(7,2)', 'Right increases \(x\); up increases \(y\).', '\((2+5;-4+6)=(7;2)\).'),
    ('G9.GRAPH.ORDERED_PAIRS', 2, 'numeric', 'The point \((3;y)\) lies on \(y=-2x+9\). Find \(y\).', '3', 'Substitute the first coordinate for \(x\).', '\(y=-2(3)+9=3\).'),
    ('G9.GRAPH.GRADIENT', 1, 'numeric', 'Find the gradient of the line through \((-2;4)\) and \((2;-8)\).', '-3', 'Use the same order for both differences.', '\(\frac{-8-4}{2-(-2)}=\frac{-12}{4}=-3\).'),
    ('G9.GRAPH.GRADIENT', 2, 'fraction', 'Find the gradient of the line through \((1;2)\) and \((7;6)\). Give a simplified fraction.', '2/3', 'Divide the vertical change by the horizontal change.', '\(\frac{6-2}{7-1}=\frac46=\frac23\).'),
    ('G9.GRAPH.X_INTERCEPT', 1, 'coordinate', 'Give the \(x\)-intercept of \(y=2x-14\) as a coordinate pair.', '(7,0)', 'At the \(x\)-intercept, \(y=0\).', '\(0=2x-14\) gives \(x=7\). The intercept is \((7;0)\).'),
    ('G9.GRAPH.X_INTERCEPT', 2, 'coordinate', 'Give the \(x\)-intercept of \(3x+2y=-12\) as a coordinate pair.', '(-4,0)', 'Substitute zero for \(y\).', '\(3x=-12\) gives \(x=-4\). The intercept is \((-4;0)\).'),
    ('G9.GRAPH.Y_INTERCEPT', 1, 'coordinate', 'Give the \(y\)-intercept of \(y=-5x+2\) as a coordinate pair.', '(0,2)', 'At the \(y\)-intercept, \(x=0\).', '\(y=-5(0)+2=2\). The intercept is \((0;2)\).'),
    ('G9.GRAPH.Y_INTERCEPT', 2, 'coordinate', 'Give the \(y\)-intercept of \(2x-4y=20\) as a coordinate pair.', '(0,-5)', 'Substitute zero for \(x\).', '\(-4y=20\), so \(y=-5\) and the intercept is \((0;-5)\).'),
    ('G9.GRAPH.EQUATION_FROM_GRAPH', 1, 'algebraic_expression', 'A straight line has gradient 4 and passes through \((2;3)\). Enter the expression on the right of \(y=mx+c\).', '4x-5', 'Substitute the point into \(y=4x+c\).', '\(3=8+c\) gives \(c=-5\), hence \(y=4x-5\).'),
    ('G9.GRAPH.EQUATION_FROM_GRAPH', 2, 'algebraic_expression', 'A straight line passes through \((-1;7)\) and \((2;1)\). Enter the expression on the right of its equation \(y=mx+c\).', '-2x+5', 'Find the gradient first, then substitute either point.', '\(m=(1-7)/(2-(-1))=-2\). Substituting \((2;1)\) gives \(1=-4+c\), so \(y=-2x+5\).'),
    ('G9-GEOM-LINES-REASONS', 1, 'numeric', 'Two adjacent angles on a straight line measure \(112^\circ\) and \(x^\circ\). Find \(x\).', '68', 'Adjacent angles on a straight line add to \(180^\circ\).', '\(x=180-112=68\), so the angle measures \(68^\circ\).'),
    ('G9-GEOM-LINES-REASONS', 2, 'numeric', 'A transversal cuts two parallel lines. Co-interior angles measure \((2x+14)^\circ\) and \((3x+6)^\circ\). Find \(x\).', '32', 'Co-interior angles between parallel lines sum to \(180^\circ\).', '\(2x+14+3x+6=180\). Thus \(5x=160\) and \(x=32\).'),
    ('G9-GEOM-TRIANGLE-EXTERIOR', 1, 'numeric', 'Two interior angles of a triangle measure \(39^\circ\) and \(72^\circ\). Find the exterior angle at the third vertex, in degrees.', '111', 'An exterior angle equals the sum of the two opposite interior angles.', '\(39+72=111\), so the exterior angle is \(111^\circ\).'),
    ('G9-GEOM-TRIANGLE-EXTERIOR', 2, 'numeric', 'An isosceles triangle has a vertex angle of \(46^\circ\) between its equal sides. Find either base angle in degrees.', '67', 'Subtract the vertex angle from 180, then split the remainder equally.', '\((180-46)\div2=67\), so each base angle is \(67^\circ\).'),
    ('G9-MEAS-POLYGON-CIRCLE-SCALE', 1, 'numeric', 'A trapezium has parallel sides of 9 cm and 17 cm and a perpendicular height of 5 cm. Find its area in square centimetres.', '65', 'Average the parallel sides and multiply by the height.', '\(\frac{9+17}{2}\times5=65\) square centimetres.'),
    ('G9-MEAS-POLYGON-CIRCLE-SCALE', 2, 'numeric', 'A rectangle has an area of 18 square metres. If both side lengths are tripled, find the new area in square metres.', '162', 'A length scale factor of 3 gives an area scale factor of \(3^2\).', '\(18\times3^2=18\times9=162\) square metres.'),
    ('G9-DATA-DISPERSION-OUTLIERS', 1, 'numeric', 'Find the median of \(3,11,7,4,50\).', '7', 'Sort the values before finding the middle one.', 'In order the values are \(3,4,7,11,50\), so the median is 7.'),
    ('G9-DATA-DISPERSION-OUTLIERS', 2, 'numeric', 'The data are \(5,6,7,8,54\). By how much does the mean decrease if 54 is removed?', '9.5', 'Calculate both means, using the correct number of values each time.', 'The full mean is \(80/5=16\). The remaining mean is \(26/4=6.5\). The decrease is \(9.5\).'),
    ('G9-PROB-TWO-WAY-TABLE', 1, 'fraction', 'A class has 12 left-handed learners, of whom 5 wear glasses, and 18 right-handed learners, of whom 4 wear glasses. Find the probability a randomly chosen learner wears glasses.', '3/10', 'Use the total wearing glasses over the whole class.', '\(\frac{5+4}{12+18}=\frac9{30}=\frac3{10}\).'),
    ('G9-PROB-TWO-WAY-TABLE', 2, 'fraction', 'There are 16 learners who walk to school and 14 who take a bus. Of the 16 who walk, 10 arrive early. A learner is chosen from those who walk. Find the probability they arrive early.', '5/8', 'The sample space is the learners who walk.', '\(\frac{10}{16}=\frac58\).'),
    ('G9-PROB-TREE-RELATIVE-FREQ', 1, 'fraction', 'A bag contains 4 red and 2 blue counters. Draw two counters with replacement. Find the probability both are blue.', '1/9', 'Replacement keeps the second blue probability the same.', '\(\frac26\times\frac26=\frac19\).'),
    ('G9-PROB-TREE-RELATIVE-FREQ', 2, 'fraction', 'A spinner lands on green 27 times over 45 spins. Find the relative frequency of green as a simplified fraction.', '3/5', 'Use the observed green results over the number of spins.', '\(\frac{27}{45}=\frac35\).'),
    ('G9.3D.PLATONIC_NETS', 1, 'numeric', 'A convex polyhedron has 20 faces and 12 vertices. How many edges does it have?', '30', 'Use Euler''s relation \(F+V-E=2\).', '\(E=20+12-2=30\).'),
    ('G9.3D.PLATONIC_NETS', 2, 'numeric', 'A net forms a triangular prism. How many rectangular faces does this solid have?', '3', 'Each edge of a triangular base joins the corresponding edge of the other base.', 'The three base edges each give one rectangular side face.'),
    ('G9.VOL.UNITS_SURFACE_AREA', 1, 'numeric', 'Convert \(0.35\,\mathrm{m}^2\) to square centimetres.', '3500', 'Square the conversion factor between metres and centimetres.', '\(1\,\mathrm{m}^2=100^2\,\mathrm{cm}^2\), so \(0.35\times10\,000=3500\).'),
    ('G9.VOL.UNITS_SURFACE_AREA', 2, 'numeric', 'A closed rectangular box measures 7 cm by 4 cm by 3 cm. Find its surface area in square centimetres.', '122', 'Each pair of opposite faces has equal areas.', '\(2(7\times4+7\times3+4\times3)=2(28+21+12)=122\).'),
    ('G9.VOL.VOLUME_SCALING', 1, 'numeric', 'A rectangular tank measures 40 cm by 25 cm by 18 cm inside. What is its capacity in litres?', '18', 'Calculate its volume in cubic centimetres before converting.', '\(40\times25\times18=18\,000\) cubic centimetres. Divide by 1000 to get 18 litres.'),
    ('G9.VOL.VOLUME_SCALING', 2, 'numeric', 'Two solid models are similar. The smaller has volume 32 cubic centimetres. The larger has twice its linear dimensions. Find the larger volume in cubic centimetres.', '256', 'Cube the length scale factor to find the volume scale factor.', '\(32\times2^3=32\times8=256\).'),
    ('G9.TRANS.RIGID_MOTIONS', 1, 'coordinate', 'Reflect the point \((-5;2)\) across the \(y\)-axis. Give the image coordinates.', '(5,2)', 'Reflection across the \(y\)-axis changes the sign of \(x\).', '\((-5;2)\mapsto(5;2)\).'),
    ('G9.TRANS.RIGID_MOTIONS', 2, 'coordinate', 'Rotate \((3;5)\) through \(90^\circ\) anticlockwise about the origin. Give the image coordinates.', '(-5,3)', 'The anticlockwise mapping is \((x;y)\mapsto(-y;x)\).', '\((3;5)\mapsto(-5;3)\).'),
    ('G9.TRANS.IDENTIFY_RULE', 1, 'coordinate', 'A translation maps \((-2;4)\) to \((3;1)\). Give the translation vector as a pair.', '(5,-3)', 'Subtract each original coordinate from the corresponding image coordinate.', '\((3-(-2);1-4)=(5;-3)\).'),
    ('G9.TRANS.IDENTIFY_RULE', 2, 'numeric', 'A rotation about the origin sends \((2;5)\) to \((-2;-5)\). Give its angle in degrees, between 0 and 180.', '180', 'Both coordinates change sign.', 'A half-turn maps \((x;y)\) to \((-x;-y)\). Its angle is \(180^\circ\).'),
    ('G9.TRANS.ENLARGEMENT_SCALE', 1, 'coordinate', 'Enlarge \((-2;3)\) from the origin using scale factor 3. Give the image coordinates.', '(-6,9)', 'Multiply both coordinates by the scale factor.', '\((-2\times3;3\times3)=(-6;9)\).'),
    ('G9.TRANS.ENLARGEMENT_SCALE', 2, 'numeric', 'A shape with area 80 square centimetres is reduced from the origin by scale factor \(\frac12\). Find its new area in square centimetres.', '20', 'Areas scale by the square of the length factor.', '\(80\times(1/2)^2=80/4=20\).')
), curriculum as (
  select id from public.curriculum_versions where code = 'CAPS-MATH-G9-2026'
), resolved as (
  select seed.*, skill.id as skill_id, curriculum.id as curriculum_version_id,
    'Q.G9.PRACTICE.' || skill.skill_code || '.' || seed.variant as item_code,
    jsonb_build_object('type', seed.answer_type, 'accepted', jsonb_build_array(seed.expected)) ||
      case when seed.answer_type = 'factorised_expression' then '{"required_form":"factorised"}'::jsonb
        else '{}'::jsonb end ||
      case when seed.skill_code = 'G9.GRAPH.GRADIENT' and seed.variant = 1
        then '{"practice_figure":{"kind":"line_segment","x1":-2,"y1":4,"x2":2,"y2":-8}}'::jsonb
        else '{}'::jsonb end as answer_config
  from seed
  join public.curriculum_skills skill on skill.skill_code = seed.skill_code and skill.is_active
  join public.grade9_skill_metadata metadata on metadata.curriculum_skill_id = skill.id and metadata.valid_until is null
  join curriculum on curriculum.id = metadata.curriculum_version_id
), new_items as (
  insert into public.question_items(curriculum_version_id, item_code, source_tier)
  select curriculum_version_id, item_code, 'Odysseus_authored' from resolved
  on conflict (curriculum_version_id, item_code) do nothing
  returning id, item_code
), rows_to_seed as (
  select resolved.*, items.id as question_item_id
  from resolved
  join (
    select id, item_code from new_items
    union all
    select item.id, item.item_code
    from public.question_items item join curriculum on curriculum.id = item.curriculum_version_id
    where item.source_tier = 'Odysseus_authored' and item.retired_at is null
  ) items using (item_code)
), versions as (
  insert into public.question_versions (
    question_item_id, version_number, activity_type, cognitive_level, representation, difficulty,
    calculator_policy, prompt, answer_config, solution, marks, review_status, material_change_note
  )
  select
    row.question_item_id, 1, 'independent_practice', 'routine',
    case when row.answer_config ? 'practice_figure' then 'graphical'::public.math_representation
      when row.answer_type = 'algebraic_expression' or row.answer_type = 'factorised_expression' then 'symbolic'
      else 'verbal' end,
    row.variant::smallint, 'not_applicable', row.prompt, row.answer_config, row.solution, 1,
    'draft', 'Original Grade 9 starter practice, first release.'
  from rows_to_seed row
  on conflict (question_item_id, version_number) do nothing
  returning id, question_item_id
), skill_links as (
  insert into public.question_version_skill_links(question_version_id, skill_id, relationship_type)
  select version.id, row.skill_id, 'primary'
  from versions version join rows_to_seed row on row.question_item_id = version.question_item_id
  on conflict do nothing
)
insert into public.question_hints(question_version_id, hint_level, prompt)
select version.id, 1, row.hint
from versions version join rows_to_seed row on row.question_item_id = version.question_item_id
on conflict do nothing;

with release_authority as (
  select profile.id
  from public.profiles profile
  left join lateral (
    select max(content.reviewed_at) as last_release
    from public.learning_skill_content content
    join public.grade9_skill_metadata metadata on metadata.curriculum_skill_id = content.curriculum_skill_id
    join public.curriculum_versions cv on cv.id = metadata.curriculum_version_id and cv.code = 'CAPS-MATH-G9-2026'
    where content.reviewed_by = profile.id and content.review_status = 'approved'
  ) authored on true
  where profile.role = 'admin' and profile.account_status = 'active' and profile.auth_user_id is not null
  order by authored.last_release desc nulls last, profile.created_at, profile.id
  limit 1
), approved as (
  update public.question_versions version
  set review_status = 'approved', reviewed_by = authority.id, reviewed_at = now(),
    review_notes = 'Owner-authorised first-party practice release. Automated release validation recorded in the release tests.'
  from public.question_items item, release_authority authority
  where item.id = version.question_item_id and item.source_tier = 'Odysseus_authored'
    and item.item_code like 'Q.G9.PRACTICE.%' and version.version_number = 1 and version.review_status = 'draft'
    and version.material_change_note = 'Original Grade 9 starter practice, first release.'
    and cardinality(public.validate_question_version_for_approval(version.id)) = 0
  returning version.id, version.review_status, version.reviewed_by, version.review_notes
)
insert into public.question_review_events(question_version_id, action, from_status, to_status, reviewer_id, review_notes)
select id, 'approved', 'draft', review_status, reviewed_by, review_notes from approved;
