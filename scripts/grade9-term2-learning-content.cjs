'use strict';

/*
 * Canonical Grade 9 Term 2 instructional and formative practice pack.
 *
 * This is deliberately the source of truth; the SQL migration and academic
 * review exports are generated from it so all 25 lessons (20 Grade 9 Term 2
 * skills + 5 Grade 8 Term 2 bridge skills) and 100 MCQs with explicit
 * misconception-specific distractor feedback can be audited directly.
 */

const d = (label, feedback) => ({ label: String(label), feedback });
const q = (prompt, correct, wrong, solution, hint, reasoning = false) => ({
  prompt,
  correct: String(correct),
  wrong,
  solution,
  hint,
  reasoning,
  reviewRecord: reasoning ? 'mathematics_reviewer_required' : 'computed_or_procedural_review_required',
});
const lesson = (skillCode, grade, slug, title, objective, explanation, workedExample, misconception, questions) => ({
  skillCode,
  grade,
  slug,
  title,
  objective,
  explanation,
  workedExample,
  misconception,
  questions,
});

const lessons = [
  // =========================================================================
  // TOPIC 1: ALGEBRAIC EXPRESSIONS (11 Grade 9 skills)
  // =========================================================================
  lesson(
    'G9.ALG.LANGUAGE',
    'Grade 9',
    'ALG-LANG',
    'Algebraic language and polynomial structure',
    'By the end of this lesson, you should be able to identify terms, coefficients, constants, variables and polynomial types accurately.',
    'An algebraic expression is made of terms separated by + or − signs outside brackets. Every term keeps the sign immediately in front of it. The numerical factor multiplying a variable is its coefficient, a term without a variable is a constant, and expressions with 1, 2 or 3 unlike terms are monomials, binomials or trinomials.',
    'Analyse 5x² − 4x − 9.\n1. Terms: 5x², −4x and −9 (three terms, so it is a trinomial).\n2. Coefficient of x² is 5; coefficient of x is −4.\n3. Constant term is −9.',
    'Do not drop the negative sign in front of a term: in 5x² − 4x − 9, the coefficient of x is −4, not 4.',
    [
      q(
        'In the expression 5x³ − 4x + 9, what is the coefficient of x?',
        '−4',
        [
          d('4', 'Dropping the minus sign misses that each term owns the sign directly before it. Read −4x together to find the coefficient of x.'),
          d('5', '5 is the coefficient of x³, not of x. Check the exponent on each term before reading its numerical factor.'),
          d('9', '9 has no variable attached, so it is the constant term rather than the coefficient of x. Look at the x term instead.'),
        ],
        'The terms are 5x³, −4x and +9. The numerical factor multiplying x is −4.',
        'Include the sign written immediately in front of the x term.',
      ),
      q(
        'How many terms are in 3a² − 7ab + 2b − 5?',
        '4 terms',
        [
          d('3 terms', 'Counting only the terms with variables omits the constant −5. Every constant separated by + or − is also a term.'),
          d('5 terms', 'Counting individual letters or factors inside 7ab splits one product term apart. Multiplication keeps −7ab as a single term.'),
          d('2 terms', 'Only + and − signs separate terms; there are three separation signs here, giving four distinct terms in total.'),
        ],
        'Addition and subtraction separate the expression into 3a², −7ab, +2b and −5, which is 4 terms.',
        'Count the pieces separated by + or − signs outside brackets.',
      ),
      q(
        'Why is 6x² + 3x − 1 called a trinomial?',
        'It has three unlike terms joined by addition or subtraction',
        [
          d('Its highest exponent is 3', 'The highest exponent in 6x² + 3x − 1 is 2, not 3, and trinomial counts terms rather than degree.'),
          d('It contains the coefficient 3 on the middle term', 'The number 3 in 3x is a coefficient; any expression with three unlike terms is a trinomial regardless of its coefficients.'),
          d('It has three different variables', 'Only the single variable x appears in 6x² + 3x − 1. Trinomial refers to having three separate terms.'),
        ],
        'The prefix tri- refers to the number of unlike terms: 6x², +3x and −1 are three separate terms.',
        'Focus on how many separate terms appear, not on exponents or coefficients.',
        true,
      ),
      q(
        'A learner says the constant term in 2y² − y − 8 is 8. What is the correction?',
        'The constant term is −8 because the subtraction sign belongs to the term',
        [
          d('There is no constant term because y appears twice', 'Having variable terms does not remove a constant term; the standalone number at the end is still a constant term.'),
          d('The constant term is 2 because it is written first', '2 multiplies y², making it the leading coefficient rather than a constant term without a variable.'),
          d('The constant term is −1 because −y has no written number', '−1 is the coefficient of y, whereas a constant term has no variable factor attached to it.'),
        ],
        'Write 2y² − y − 8 as 2y² + (−1)y + (−8). The term without a variable is −8.',
        'Check which term has no variable and keep the sign in front of it.',
        true,
      ),
    ],
  ),

  lesson(
    'G9.ALG.LIKE_TERMS',
    'Grade 9',
    'ALG-LIKE',
    'Identifying and combining like terms',
    'By the end of this lesson, you should be able to identify like terms and simplify algebraic expressions by combining them.',
    'Like terms have the exact same variable factors raised to the exact same exponents, although their order of multiplication can differ (for example xy and yx). Combine like terms by adding or subtracting their coefficients while keeping the variable part unchanged.',
    'Simplify 4a² − 6a + a² + 2a.\n1. Group a² terms: 4a² + 1a² = 5a².\n2. Group a terms: −6a + 2a = −4a.\n3. Final simplified form: 5a² − 4a.',
    'Combining like terms never changes the exponents: 4a² + a² is 5a², not 5a⁴.',
    [
      q(
        'Simplify 7x − 3y + 2x + 5y.',
        '9x + 2y',
        [
          d('9x − 8y', 'Adding 3 and 5 ignores that −3y is negative while +5y is positive. Combine −3 + 5 carefully on a number line.'),
          d('5x + 2y', 'Subtracting 2x from 7x reverses the + sign in front of 2x. Keep the sign written immediately before each term.'),
          d('11xy', 'x-terms and y-terms are unlike and cannot merge into an xy product term. Keep the x and y totals separate.'),
        ],
        'Group like terms: (7x + 2x) + (−3y + 5y) = 9x + 2y.',
        'Collect the x-terms together and the y-terms together separately.',
      ),
      q(
        'Simplify 4a² − 6a + a² + 2a.',
        '5a² − 4a',
        [
          d('4a² − 4a', 'Treating +a² as having coefficient 0 drops a whole term. Remember that a² means 1a² when adding coefficients.'),
          d('5a⁴ − 4a²', 'Adding exponents applies to multiplying powers, not adding like terms. Keep the variable powers a² and a unchanged.'),
          d('5a² + 8a', 'Adding 6 and 2 treats −6a as positive. Start at −6 and add 2 to get −4 for the a-term.'),
        ],
        'Combine a² terms: 4a² + 1a² = 5a². Combine a terms: −6a + 2a = −4a. Result: 5a² − 4a.',
        'Remember that a² has an invisible coefficient of 1, and keep the exponents fixed.',
      ),
      q(
        'Which pair consists of like terms?',
        '−3xy² and 7y²x',
        [
          d('4x²y and 4xy²', 'In 4x²y the x is squared, whereas in 4xy² the y is squared. Matching exponents must sit on the same variables.'),
          d('5a and 5a²', 'Sharing a coefficient of 5 does not make terms like. Because a¹ and a² have different exponents, they cannot be added.'),
          d('−2mn and 6mp', 'The second variable differs (n versus p), so the variable factors do not match identically.'),
        ],
        'Multiplication is commutative, so y²x = xy². Both −3xy² and 7y²x have the identical variable part xy².',
        'Check both the letters and which exponent belongs to each letter.',
        true,
      ),
      q(
        'A learner writes 5m + 2m² = 7m³. What error was made?',
        'm and m² are unlike terms because their exponents differ',
        [
          d('The coefficients should be multiplied to give 10m³', 'Multiplying coefficients and adding exponents only applies to 5m × 2m², not to an addition expression.'),
          d('The exponent should stay 2, giving 7m²', '5m has exponent 1 while 2m² has exponent 2, so their coefficients cannot be added at all.'),
          d('The learner should subtract the coefficients to get 3m', 'Changing addition to subtraction does not fix the issue; unlike terms remain separate in simplified form.'),
        ],
        'Addition only combines terms with identical variable powers. Because m¹ and m² have different exponents, 5m + 2m² is already simplified.',
        'Ask whether the two terms share the exact same exponent on m.',
        true,
      ),
    ],
  ),

  lesson(
    'G9.ALG.SUBSTITUTION',
    'Grade 9',
    'ALG-SUB',
    'Substituting values into algebraic expressions',
    'By the end of this lesson, you should be able to substitute positive and negative integers into expressions using brackets and order of operations.',
    'Substitution replaces each variable with its given numerical value. Always place negative values inside brackets before applying exponents or multiplication, then follow BODMAS: brackets, powers, multiplication/division, addition/subtraction.',
    'Evaluate 2a² − 5a when a = −3.\n1. Substitute with brackets: 2(−3)² − 5(−3).\n2. Power first: (−3)² = 9.\n3. Multiply: 2(9) = 18 and −5(−3) = +15.\n4. Add: 18 + 15 = 33.',
    'Do not multiply 2 × (−3) before squaring in 2a²: exponents come before multiplication.',
    [
      q(
        'Find the value of 3x − 7 when x = −4.',
        '−19',
        [
          d('5', 'Using +4 instead of −4 gives 12 − 7 = 5. Keep the negative sign when multiplying 3 by −4.'),
          d('−5', 'Calculating −12 + 7 reverses the subtraction sign in front of 7. Subtracting 7 moves further left from −12.'),
          d('−33', 'Evaluating 3 × (−4 − 7) places brackets that are not in 3x − 7. Multiply 3 by −4 before subtracting 7.'),
        ],
        'Substitute x = −4: 3(−4) − 7 = −12 − 7 = −19.',
        'Multiply 3 by −4 first, then subtract 7.',
      ),
      q(
        'Evaluate 2a² − 5a when a = −3.',
        '33',
        [
          d('3', 'Calculating 18 − 15 misses that subtracting 5(−3) means adding 15. Multiply the two negatives: −5 × (−3) = +15.'),
          d('−3', 'Writing 2(−9) + 15 treats (−3)² as negative. Squaring a negative number inside brackets gives +9.'),
          d('51', 'Computing (2 × −3)² = 36 multiplies before squaring. The exponent 2 applies only to a, not to 2.'),
        ],
        'Substitute a = −3: 2(−3)² − 5(−3) = 2(9) + 15 = 18 + 15 = 33.',
        'Square (−3) before multiplying by 2, and watch the double negative in −5(−3).',
      ),
      q(
        'Evaluate x² − y² when x = −5 and y = −2.',
        '21',
        [
          d('29', 'Adding 25 + 4 changes the subtraction between x² and y² into addition because y is negative. Square (−2) first, then subtract.'),
          d('−21', 'Treating (−5)² as −25 drops the brackets around −5. A negative number squared is positive.'),
          d('9', 'Computing (−5 − (−2))² = (−3)² = 9 squares the difference instead of finding each square separately first.'),
        ],
        'Substitute with brackets: (−5)² − (−2)² = 25 − 4 = 21.',
        'Find (−5)² and (−2)² separately, then subtract the second square from the first.',
        true,
      ),
      q(
        'Why should brackets be written around −4 when substituting p = −4 into p²?',
        'Because (−4)² = 16, whereas −4² without brackets means −16',
        [
          d('Because brackets turn every negative answer into a positive one automatically', 'Brackets do not force all answers positive—for example (−4)³ = −64. They show that the negative sign is part of the base.'),
          d('Because without brackets p² becomes 2 × (−4)', 'Exponents represent repeated multiplication, not multiplying by 2; brackets ensure the sign is included in the base.'),
          d('Because p² cannot be evaluated for negative numbers without brackets', 'Negative numbers can be squared cleanly; brackets simply clarify that −4, not 4, is being squared.'),
        ],
        'In p², the entire value of p is squared. Writing (−4)² = (−4)(−4) = 16 prevents misreading it as −(4²) = −16.',
        'Compare what the exponent 2 applies to with brackets versus without brackets.',
        true,
      ),
    ],
  ),

  lesson(
    'G9.ALG.DISTRIBUTIVE',
    'Grade 9',
    'ALG-DIST',
    'Applying the distributive property',
    'By the end of this lesson, you should be able to expand single-bracket expressions with positive and negative factors and simplify like terms.',
    'The distributive law states that a(b + c) = ab + ac. Multiply the factor outside the bracket—including its sign—by every single term inside the bracket, then collect any like terms.',
    'Expand and simplify 5(x + 2) − 2(x − 4).\n1. First bracket: 5(x) + 5(2) = 5x + 10.\n2. Second bracket: −2(x) + (−2)(−4) = −2x + 8.\n3. Combine like terms: 3x + 18.',
    'A negative factor outside a bracket flips the sign of every term inside: −2(x − 4) = −2x + 8, not −2x − 8.',
    [
      q(
        'Expand 4(3x − 5).',
        '12x − 20',
        [
          d('12x − 5', 'Multiplying 4 only by 3x leaves −5 untouched. Distribute the 4 across every term inside the bracket.'),
          d('7x − 9', 'Adding 4 to 3 and −5 treats distribution as addition instead of multiplication. Multiply 4 by each term.'),
          d('12x + 20', 'Multiplying +4 by −5 gives a negative product, not positive. Check the signs of both factors.'),
        ],
        'Distribute 4 to both terms: 4(3x) + 4(−5) = 12x − 20.',
        'Multiply 4 by 3x and also multiply 4 by −5.',
      ),
      q(
        'Expand −3(2y − 7).',
        '−6y + 21',
        [
          d('−6y − 21', 'Multiplying −3 by −7 gives +21 because both factors are negative. Watch the second sign when distributing a negative.'),
          d('−6y − 7', 'The factor −3 was distributed to 2y only and skipped −7. Multiply every term inside the bracket by −3.'),
          d('6y − 21', 'This reversed both signs instead of multiplying −3 × 2y = −6y and −3 × (−7) = +21.'),
        ],
        'Multiply each term by −3: (−3)(2y) + (−3)(−7) = −6y + 21.',
        'Remember that a negative times a negative produces a positive term.',
      ),
      q(
        'Expand and simplify 5(x + 2) − 2(x − 4).',
        '3x + 18',
        [
          d('3x + 2', 'Writing −2(x − 4) as −2x − 8 misses that −2 × (−4) = +8. Check the sign of the last product.'),
          d('3x − 2', 'Leaving the constants as 2 − 4 ignores that both 5 and −2 multiply the constants inside their brackets.'),
          d('7x + 18', 'Adding 5x + 2x ignores the minus sign in front of the second bracket. Combine 5x − 2x = 3x.'),
        ],
        '5(x + 2) − 2(x − 4) = 5x + 10 − 2x + 8 = 3x + 18.',
        'Expand both brackets carefully with signs first, then collect like terms.',
        true,
      ),
      q(
        'A learner writes 3(x + 5) = 3x + 5. What is the error?',
        'The factor 3 must multiply both x and 5, giving 3x + 15',
        [
          d('The 3 should be added to x and 5 to give x + 8', 'Brackets next to a number indicate multiplication, not addition across terms.'),
          d('The x and 5 should be added first to give 3(5x)', 'x and 5 are unlike terms, so they cannot be combined inside the bracket before multiplying.'),
          d('Only the constant 5 should be multiplied by 3, giving x + 15', 'Distributivity multiplies every term in the bracket—both the variable term and the constant term.'),
        ],
        'The distributive law multiplies the outside factor by every term inside: 3(x) + 3(5) = 3x + 15.',
        'Check whether every term inside the bracket was multiplied by 3.',
        true,
      ),
    ],
  ),

  lesson(
    'G9.ALG.EXPAND.MONOMIAL',
    'Grade 9',
    'ALG-MONO',
    'Multiplying a monomial by a polynomial',
    'By the end of this lesson, you should be able to expand a monomial times a polynomial using exponent laws and simplify like terms.',
    'When multiplying a monomial by each term of a polynomial, multiply the signed coefficients and add the exponents of matching bases (xᵐ × xⁿ = xᵐ⁺ⁿ). Then collect any like terms.',
    'Expand −3a²(2a − 5b).\n1. First term: (−3a²)(2a¹) = −6a³.\n2. Second term: (−3a²)(−5b) = +15a²b.\n3. Combined: −6a³ + 15a²b.',
    'Do not multiply exponents when multiplying terms with the same base: a² × a¹ = a³, not a².',
    [
      q(
        'Expand 2x(3x² − 4x + 5).',
        '6x³ − 8x² + 10x',
        [
          d('6x² − 8x + 10', 'This multiplied the coefficients by 2 but forgot to multiply each term by x as well. Add 1 to each x-exponent.'),
          d('5x³ − 2x² + 7x', 'Adding coefficients (2 + 3, 2 − 4, 2 + 5) instead of multiplying misapplies the distributive law.'),
          d('6x³ − 8x + 10x', 'In 2x × (−4x), multiplying x¹ by x¹ gives x², not x. Check the exponent on the middle term.'),
        ],
        'Distribute 2x to all three terms: 2x(3x²) + 2x(−4x) + 2x(5) = 6x³ − 8x² + 10x.',
        'Multiply both the number and the x factor into all three terms.',
      ),
      q(
        'Expand −3a²(2a − 5b).',
        '−6a³ + 15a²b',
        [
          d('−6a² + 15a²b', 'Multiplying a² by a¹ adds exponents to give a³, not a². Remember that a has an exponent of 1.'),
          d('−6a³ − 15a²b', 'Both −3 and −5 are negative, so their product is +15, not −15. Recheck the second term’s sign.'),
          d('−6a³ + 15ab', 'The exponent on a² cannot disappear when multiplying by −5b. Keep the full a² factor in −3a² × (−5b).'),
        ],
        '(−3a²)(2a) = −6a³ and (−3a²)(−5b) = +15a²b, giving −6a³ + 15a²b.',
        'Track the sign and the exponent of a in each product separately.',
      ),
      q(
        'Expand and simplify x(x + 4) − 2x(x − 3).',
        '−x² + 10x',
        [
          d('−x² − 2x', 'Writing −2x(x − 3) as −2x² − 6x misses that −2x × (−3) = +6x. Check the sign before combining x-terms.'),
          d('3x² + 10x', 'Adding x² + 2x² ignores the negative sign on −2x(x). Combine 1x² − 2x² = −x².'),
          d('−x² + 4x − 6', 'This left −3 unmultiplied by x in the second bracket. Distribute −2x to both x and −3.'),
        ],
        'x(x + 4) − 2x(x − 3) = x² + 4x − 2x² + 6x = −x² + 10x.',
        'Expand both monomial products first, paying close attention to −2x × (−3).',
        true,
      ),
      q(
        'Why is 3x² × 4x³ equal to 12x⁵ and not 12x⁶?',
        'Multiply the coefficients and add exponents on the same base: 2 + 3 = 5',
        [
          d('Because exponents are always added and coefficients are also added', 'Coefficients are multiplied (3 × 4 = 12), while exponents on matching bases are added (2 + 3 = 5).'),
          d('Because 3x² × 4x³ actually equals 12x⁶ by the power law', 'The power law (x²)³ = x⁶ multiplies exponents on a single power; multiplying x² × x³ counts 2 + 3 = 5 factors of x.'),
          d('Because x² and x³ are like terms so their exponents stay small', 'x² and x³ are unlike terms, yet any terms can be multiplied by multiplying coefficients and adding matching-base exponents.'),
        ],
        '3x² × 4x³ = (3 × 4)(x · x · x · x · x) = 12x⁵. Multiplying same-base powers adds exponents.',
        'Think of x² × x³ as how many factors of x are multiplied in total.',
        true,
      ),
    ],
  ),

  lesson(
    'G9.ALG.EXPAND.BINOMIAL',
    'Grade 9',
    'ALG-BINO',
    'Expanding the product of two binomials',
    'By the end of this lesson, you should be able to multiply two binomials systematically and simplify the resulting trinomial or binomial.',
    'Multiply every term in the first binomial by every term in the second binomial—four products in total (First, Outer, Inner, Last)—then combine the middle like terms. When the two binomials are conjugates (x − a)(x + a), the middle terms cancel to leave x² − a².',
    'Expand (2x − 1)(x + 4).\n1. First: 2x(x) = 2x².\n2. Outer: 2x(4) = +8x.\n3. Inner: (−1)(x) = −x.\n4. Last: (−1)(4) = −4.\n5. Combine: 2x² + 7x − 4.',
    'Do not multiply only First and Last terms: omitting the Outer and Inner cross terms loses the middle term.',
    [
      q(
        'Expand and simplify (x + 3)(x + 5).',
        'x² + 8x + 15',
        [
          d('x² + 15', 'Multiplying only x × x and 3 × 5 skips the outer 5x and inner 3x cross products. Four products are needed.'),
          d('x² + 15x + 8', 'This swapped the sum (3 + 5 = 8) and the product (3 × 5 = 15). The middle coefficient is the sum, and the constant is the product.'),
          d('2x + 8', 'Adding the two binomials instead of multiplying ignores that adjacent brackets signify multiplication.'),
        ],
        '(x + 3)(x + 5) = x² + 5x + 3x + 15 = x² + 8x + 15.',
        'Compute all four products (First, Outer, Inner, Last) and combine the x-terms.',
      ),
      q(
        'Expand and simplify (2x − 1)(x + 4).',
        '2x² + 7x − 4',
        [
          d('2x² + 9x − 4', 'Adding 8x + 1x misses the minus sign in −1(x). Combine +8x − 1x carefully.'),
          d('2x² + 3x − 4', 'Using 4 − 1 = 3 ignores that the 2 in 2x multiplies 4 to give 8x before subtracting x.'),
          d('2x² + 7x + 4', 'Multiplying −1 by +4 gives −4, not +4. Check the sign of the Last product.'),
        ],
        '2x(x) + 2x(4) − 1(x) − 1(4) = 2x² + 8x − x − 4 = 2x² + 7x − 4.',
        'Multiply 2x by both x and +4, then multiply −1 by both x and +4.',
      ),
      q(
        'Expand and simplify (x − 6)(x + 6).',
        'x² − 36',
        [
          d('x² − 12x − 36', 'The outer term is +6x and the inner term is −6x, which sum to 0 instead of −12x.'),
          d('x² + 36', 'Multiplying −6 by +6 gives −36, not +36. Opposite signs yield a negative constant term.'),
          d('x² − 12x + 36', 'This is the expansion of (x − 6)², not (x − 6)(x + 6). Notice one bracket has +6 and the other has −6.'),
        ],
        '(x − 6)(x + 6) = x² + 6x − 6x − 36 = x² − 36.',
        'Check what happens when you add the outer and inner terms +6x and −6x.',
        true,
      ),
      q(
        'A learner expands (x + 4)(x − 3) as x² − 12. Which step was missed?',
        'The outer and inner products −3x and +4x combine to give +x',
        [
          d('The constant should be +12 because two brackets are multiplied', 'Multiplying +4 by −3 genuinely gives −12; the mistake is omitting the two cross terms.'),
          d('The x terms should multiply to 2x instead of x²', 'x × x correctly equals x²; what is missing is the sum of the outer and inner products.'),
          d('The outer and inner products cancel to 0 here', 'Outer −3x and inner +4x have different magnitudes, so they combine to +x rather than cancelling.'),
        ],
        'Full expansion: x² − 3x + 4x − 12 = x² + x − 12. Skipping the cross terms omits +x.',
        'List the four pairwise products and check which two were left out.',
        true,
      ),
    ],
  ),

  lesson(
    'G9.ALG.EXPAND.BINOMIAL_SQUARE',
    'Grade 9',
    'ALG-SQBIN',
    'Squaring a binomial',
    'By the end of this lesson, you should be able to expand the square of a binomial accurately without omitting the middle term.',
    'Squaring a binomial means multiplying it by itself: (a + b)² = (a + b)(a + b) = a² + 2ab + b², and (a − b)² = a² − 2ab + b². Always include twice the product of the two terms in the middle.',
    'Expand (2a − 3)².\n1. Rewrite as (2a − 3)(2a − 3).\n2. Square first term: (2a)² = 4a².\n3. Double the product: 2(2a)(−3) = −12a.\n4. Square last term: (−3)² = +9.\n5. Result: 4a² − 12a + 9.',
    'Never distribute an exponent across addition or subtraction: (a + b)² is a² + 2ab + b², never a² + b².',
    [
      q(
        'Expand (x + 5)².',
        'x² + 10x + 25',
        [
          d('x² + 25', 'Squaring x and 5 separately drops the middle term 2(x)(5) = 10x. Rewrite as (x + 5)(x + 5) to see all four products.'),
          d('x² + 5x + 25', 'Only one cross product (5x) was included instead of both outer 5x and inner 5x. Double the product for the middle term.'),
          d('x² + 10x + 10', 'Doubling 5 instead of squaring 5 gives 10 for the constant term. Multiply 5 × 5 for the last term.'),
        ],
        '(x + 5)² = (x + 5)(x + 5) = x² + 5x + 5x + 25 = x² + 10x + 25.',
        'Write (x + 5)(x + 5) and compute all four products.',
      ),
      q(
        'Expand (2a − 3)².',
        '4a² − 12a + 9',
        [
          d('4a² − 9', 'This drops the middle term and uses the wrong sign on the last term, confusing (2a − 3)² with (2a − 3)(2a + 3).'),
          d('4a² − 6a + 9', 'Using −6a forgets to double the product (2a)(−3). Both outer and inner products equal −6a, totalling −12a.'),
          d('2a² − 12a + 9', 'Only the variable a was squared instead of the whole term 2a. Square both 2 and a to get 4a².'),
        ],
        '(2a − 3)² = (2a)² + 2(2a)(−3) + (−3)² = 4a² − 12a + 9.',
        'Square 2a, double the product of 2a and −3, and square −3.',
      ),
      q(
        'Expand and simplify (x − 4)² − x².',
        '−8x + 16',
        [
          d('16', 'Expanding (x − 4)² as x² + 16 drops the −8x middle term before subtracting x².'),
          d('−16', 'Confusing (x − 4)² with x² − 16 loses the middle term and flips the sign of (−4)².'),
          d('2x² − 8x + 16', 'Adding x² + x² ignores the subtraction sign in front of the trailing −x². Cancel x² − x² = 0.'),
        ],
        '(x − 4)² − x² = (x² − 8x + 16) − x² = −8x + 16.',
        'Expand (x − 4)² into all three terms first, then subtract x².',
        true,
      ),
      q(
        'Why is (x + 3)² not equal to x² + 9 for x = 2?',
        'At x = 2, (2 + 3)² = 25 whereas 2² + 9 = 13; the middle term 6x is missing',
        [
          d('Because (2 + 3)² equals 10 and 2² + 9 equals 13', '(2 + 3)² is 5² = 25, not 5 × 2 = 10. Squaring multiplies 5 by itself.'),
          d('Because exponents never work when x is positive', 'Exponents work for every real value; the mismatch comes from omitting the 2ab = 6x term.'),
          d('Because (x + 3)² should equal x² + 3x + 9 instead', 'At x = 2, x² + 3x + 9 gives 19, still short of 25. Both outer and inner 3x terms are needed, giving 6x.'),
        ],
        'Testing x = 2: (2 + 3)² = 5² = 25, while 2² + 9 = 13. The difference 12 is exactly the missing middle term 6(2).',
        'Substitute x = 2 into both expressions and compare their values.',
        true,
      ),
    ],
  ),

  lesson(
    'G9.ALG.FACTOR.COMMON',
    'Grade 9',
    'ALG-HCF',
    'Factorising by highest common factor',
    'By the end of this lesson, you should be able to factorise expressions completely by taking out the highest common numerical, variable or bracket factor.',
    'Factorisation reverses the distributive law. Find the highest common factor (HCF) of all coefficients and the lowest shared power of each common variable, write it outside a bracket, and divide every original term by that HCF. Check your answer by expanding.',
    'Factorise 6x²y − 9xy².\n1. HCF of 6 and 9 is 3.\n2. Lowest shared powers: x¹ and y¹ → HCF = 3xy.\n3. Divide each term by 3xy: 6x²y ÷ 3xy = 2x and −9xy² ÷ 3xy = −3y.\n4. Result: 3xy(2x − 3y).',
    'When a term equals the HCF itself, dividing leaves 1 inside the bracket—never 0 or an empty space.',
    [
      q(
        'Factorise completely: 12x + 18.',
        '6(2x + 3)',
        [
          d('3(4x + 6)', '3 is a common factor, but 4x and 6 still share a factor of 2. Always pull out the highest common factor, 6.'),
          d('2(6x + 9)', '2 is common, yet 6x + 9 still shares a factor of 3. Factorising completely requires the HCF of 12 and 18.'),
          d('6(2x + 18)', 'Only 12x was divided by 6 while 18 remained undivided. Divide every term inside the bracket by the HCF.'),
        ],
        'HCF(12, 18) = 6. Dividing each term by 6 gives 6(2x + 3).',
        'Find the greatest integer that divides both 12 and 18, then divide both terms by it.',
      ),
      q(
        'Factorise completely: 6x²y − 9xy².',
        '3xy(2x − 3y)',
        [
          d('3(2x²y − 3xy²)', 'Only the numerical HCF was removed; both terms also share the variable factors x and y.'),
          d('3x²y²(2 − 3)', 'You cannot take out x²y² because the first term only has y¹ and the second only has x¹. Use the lowest shared powers.'),
          d('3xy(2xy − 3xy)', 'Expanding 3xy(2xy − 3xy) gives 6x²y² − 9x²y², which has too many variables. Subtract exponents when dividing out xy.'),
        ],
        'The HCF is 3xy. Dividing 6x²y by 3xy gives 2x, and −9xy² by 3xy gives −3y, so 3xy(2x − 3y).',
        'Take out the HCF of the numbers and the lowest shared power of each common letter.',
      ),
      q(
        'Factorise completely: 4a(x − 2) + 5(x − 2).',
        '(x − 2)(4a + 5)',
        [
          d('(x − 2)²(4a + 5)', 'A shared bracket factor is written once outside, not squared. Expanding (x − 2)²(4a + 5) would be cubic.'),
          d('4a + 5(x − 2)', 'Removing one bracket without keeping (x − 2) as a common factor changes the expression’s value.'),
          d('(x − 2)(4a − 5)', 'The sign before 5(x − 2) is positive, so the second factor must preserve +5 rather than −5.'),
        ],
        'Both terms share the common bracket factor (x − 2). Factoring it out leaves 4a + 5 inside the second bracket.',
        'Treat the entire repeated bracket (x − 2) as one shared common factor.',
        true,
      ),
      q(
        'A learner writes 8x² + 4x = 4x(2x). What error was made?',
        'Dividing 4x by 4x leaves 1, so the factorised form is 4x(2x + 1)',
        [
          d('The HCF of 8x² and 4x should be 2x, not 4x', '4x is indeed the highest common factor; the error is dropping the +1 term inside the bracket.'),
          d('8x² + 4x cannot be factorised because the terms are unlike', 'Unlike terms can still share common factors—both 8x² and 4x are divisible by 4x.'),
          d('Dividing 4x by 4x leaves 4, giving 4x(2x + 4)', 'Expanding 4x(2x + 4) produces 8x² + 16x instead of 8x² + 4x. Any non-zero term divided by itself is 1.'),
        ],
        'Check by expanding: 4x(2x) = 8x², which loses +4x. Because 4x ÷ 4x = 1, the complete factorisation is 4x(2x + 1).',
        'Expand the learner’s answer to see which term disappeared.',
        true,
      ),
    ],
  ),

  lesson(
    'G9.ALG.FACTOR.DOTS',
    'Grade 9',
    'ALG-DOTS',
    'Factorising a difference of two squares',
    'By the end of this lesson, you should be able to recognise and factorise a difference of two squares, including after removing a common factor.',
    'A difference of two squares has two perfect-square terms separated by subtraction: a² − b² = (a − b)(a + b). Always check for a highest common factor first—sometimes a hidden difference of squares appears only after pulling out an HCF.',
    'Factorise 2x² − 50.\n1. Take out the HCF 2 first: 2(x² − 25).\n2. Recognise x² − 5² inside the bracket.\n3. Apply DOTS: 2(x − 5)(x + 5).',
    'Do not write a² − b² as (a − b)², and remember that a sum of two squares like a² + b² does not factorise with this rule.',
    [
      q(
        'Factorise completely: x² − 49.',
        '(x − 7)(x + 7)',
        [
          d('(x − 7)²', 'Expanding (x − 7)² gives x² − 14x + 49, which has a middle term and +49 instead of −49. Use opposite signs.'),
          d('(x − 49)(x + 1)', 'Expanding (x − 49)(x + 1) leaves a middle term −48x. Take the square root of 49 to get 7.'),
          d('(x − 24.5)(x + 24.5)', 'Halving 49 instead of taking √49 uses the wrong operation. Find the number whose square is 49.'),
        ],
        'Since 49 = 7², x² − 49 = x² − 7² = (x − 7)(x + 7).',
        'Write 49 as a square, then use one minus bracket and one plus bracket.',
      ),
      q(
        'Factorise completely: 9a² − 16b².',
        '(3a − 4b)(3a + 4b)',
        [
          d('(9a − 16b)(9a + 16b)', 'Expanding gives 81a² − 256b². Remember to take the square roots of the coefficients 9 and 16 as well.'),
          d('(3a − 4b)²', 'Squaring (3a − 4b) produces 9a² − 24ab + 16b², which does not match 9a² − 16b².'),
          d('(3a − 8b)(3a + 8b)', 'Halving 16 gives 8 instead of √16 = 4. Check that 4² = 16.'),
        ],
        '9a² = (3a)² and 16b² = (4b)², so 9a² − 16b² = (3a − 4b)(3a + 4b).',
        'Find the square root of both the number and the variable in each term.',
      ),
      q(
        'Factorise completely: 2x² − 50.',
        '2(x − 5)(x + 5)',
        [
          d('2(x² − 25)', 'Pulling out the HCF 2 is a great first step, but x² − 25 is still a difference of two squares and must be factorised further.'),
          d('(2x − 5)(2x + 5)', 'Expanding (2x − 5)(2x + 5) gives 4x² − 25, not 2x² − 50. Take out the common factor 2 first.'),
          d('2(x − 5)²', 'Expanding 2(x − 5)² gives 2x² − 20x + 50, which has a middle term and +50 instead of −50.'),
        ],
        'Take out the HCF first: 2x² − 50 = 2(x² − 25) = 2(x − 5)(x + 5).',
        'Look for a common numerical factor before checking for perfect squares.',
        true,
      ),
      q(
        'Why can x² + 25 not be factorised over the real numbers using difference of two squares?',
        'It is a sum of squares, and neither (x + 5)² nor (x − 5)(x + 5) expands to x² + 25',
        [
          d('Because 25 is not a perfect square', '25 is the perfect square 5²; the obstacle is the plus sign between the two squares.'),
          d('Because x² + 25 actually factorises as (x + 5)(x + 5)', '(x + 5)(x + 5) expands to x² + 10x + 25, which has an extra 10x term.'),
          d('Because difference of two squares only works when the constant is even', 'Parity does not matter—for example x² − 25 = (x − 5)(x + 5) works cleanly whenever the sign is subtraction.'),
        ],
        'DOTS requires subtraction: (x − 5)(x + 5) = x² − 25, while (x + 5)² = x² + 10x + 25. Neither equals x² + 25.',
        'Test expanding both (x + 5)² and (x − 5)(x + 5) to compare with x² + 25.',
        true,
      ),
    ],
  ),

  lesson(
    'G9.ALG.FACTOR.TRINOMIAL',
    'Grade 9',
    'ALG-TRIN',
    'Factorising quadratic trinomials',
    'By the end of this lesson, you should be able to factorise monic quadratic trinomials x² + bx + c (and remove a common factor first when present).',
    'To factorise x² + bx + c into (x + p)(x + q), find two integers p and q whose product is c and whose sum is b. Use the sign of c first: a positive c means p and q share the same sign as b; a negative c means they have opposite signs with the larger magnitude matching b. Always check for an HCF first.',
    'Factorise x² − 5x − 14.\n1. Product c = −14 (opposite signs), sum b = −5.\n2. Factor pairs of 14: 1 & 14, 2 & 7.\n3. −7 + 2 = −5 and (−7)(2) = −14.\n4. Result: (x − 7)(x + 2).',
    'Do not guess signs without expanding back: swapping the signs flips the sign of the middle term.',
    [
      q(
        'Factorise: x² + 7x + 12.',
        '(x + 3)(x + 4)',
        [
          d('(x + 2)(x + 6)', '2 × 6 = 12, but 2 + 6 = 8 instead of 7. Check that the factor pair adds to the middle coefficient 7.'),
          d('(x + 1)(x + 12)', '1 × 12 = 12, yet 1 + 12 = 13 rather than 7. Look for a closer pair of factors of 12.'),
          d('(x − 3)(x − 4)', 'Two negative constants give (−3) + (−4) = −7 for the middle term, not +7.'),
        ],
        'We need two numbers multiplying to +12 and adding to +7: 3 and 4. So x² + 7x + 12 = (x + 3)(x + 4).',
        'List factor pairs of 12 and find the pair whose sum is 7.',
      ),
      q(
        'Factorise: x² − 5x − 14.',
        '(x − 7)(x + 2)',
        [
          d('(x + 7)(x − 2)', 'Expanding gives x² + 5x − 14, which has +5x instead of −5x. Put the minus sign on the larger magnitude factor.'),
          d('(x − 7)(x − 2)', 'Multiplying (−7)(−2) gives +14 instead of −14, and (−7) + (−2) = −9. Opposite signs are needed for −14.'),
          d('(x − 14)(x + 1)', '−14 + 1 = −13, not −5. Try the other factor pair of 14.'),
        ],
        'Product is −14 and sum is −5. Using −7 and +2: (−7)(2) = −14 and −7 + 2 = −5, giving (x − 7)(x + 2).',
        'Because −14 is negative, the two numbers have opposite signs and differ by 5.',
      ),
      q(
        'Factorise completely: 2x² − 10x + 12.',
        '2(x − 2)(x − 3)',
        [
          d('2(x² − 5x + 6)', 'Factoring out the HCF 2 is right, but x² − 5x + 6 still factorises into two linear brackets.'),
          d('2(x − 6)(x + 1)', '(−6)(+1) = −6, not +6. Because +6 is positive and −5 is negative, both numbers must be negative.'),
          d('(2x − 2)(2x − 3)', 'Expanding gives 4x² − 10x + 6 instead of 2x² − 10x + 12. Pull the common factor 2 outside once.'),
        ],
        'Take out HCF 2: 2(x² − 5x + 6). Two numbers multiplying to +6 and adding to −5 are −2 and −3: 2(x − 2)(x − 3).',
        'Remove the common factor 2 first, then factorise the simpler trinomial inside.',
        true,
      ),
      q(
        'A learner factorises x² − 2x − 15 as (x + 5)(x − 3). How does expanding check this?',
        'Expanding gives x² + 2x − 15, so the signs must swap to (x − 5)(x + 3)',
        [
          d('Expanding gives x² − 2x − 15, so the learner is already correct', 'Check the middle terms carefully: +5x − 3x = +2x, which has the opposite sign from −2x.'),
          d('Expanding gives x² − 8x + 15, so both signs should be negative', '(+5)(−3) is −15, not +15, and +5 − 3 is +2. Only the signs on 5 and 3 need to swap.'),
          d('Expanding cannot check factorisation because they are unrelated operations', 'Expanding is the exact reverse of factorisation, making it the most reliable check.'),
        ],
        '(x + 5)(x − 3) = x² − 3x + 5x − 15 = x² + 2x − 15. Swapping the signs gives (x − 5)(x + 3) = x² − 2x − 15.',
        'Multiply out (x + 5)(x − 3) and compare the middle term with −2x.',
        true,
      ),
    ],
  ),

  lesson(
    'G9.ALG.FRACTIONS.SIMPLIFY',
    'Grade 9',
    'ALG-FRAC',
    'Simplifying algebraic fractions by factorisation',
    'By the end of this lesson, you should be able to simplify algebraic fractions by factorising numerator and denominator before cancelling common factors.',
    'You may only cancel factors that multiply the entire numerator and the entire denominator. Never cancel terms separated by + or − signs. Factorise both top and bottom first (using HCF, DOTS or trinomials), note any restriction where the denominator would be zero, then cancel identical factors.',
    'Simplify (x² − 9) / (x + 3) where x ≠ −3.\n1. Factorise numerator via DOTS: (x − 3)(x + 3).\n2. Write fraction: (x − 3)(x + 3) / (x + 3).\n3. Cancel common factor (x + 3).\n4. Result: x − 3.',
    'Never cancel across addition or subtraction: (x + 6)/x does NOT simplify to 6.',
    [
      q(
        'Simplify (6x + 12) / 3.',
        '2x + 4',
        [
          d('2x + 12', 'Only 6x was divided by 3 while +12 remained undivided. Factor out 3 from the whole numerator first: 3(2x + 4).'),
          d('6x + 4', 'Only 12 was divided by 3 while 6x stayed unchanged. Dividing a sum by 3 divides every term in the numerator.'),
          d('6x', 'Adding 6x + 12 as if they were like terms to get 18x mixes a variable term with a constant.'),
        ],
        'Factorise the numerator: 3(2x + 4) / 3. Cancelling the common factor 3 leaves 2x + 4.',
        'Factorise 6x + 12 first so every term in the numerator is divided by 3.',
      ),
      q(
        'Simplify (x² − 9) / (x + 3), where x ≠ −3.',
        'x − 3',
        [
          d('x + 3', 'After factoring (x − 3)(x + 3), the matching factor (x + 3) cancels, leaving the remaining factor x − 3.'),
          d('x² − 3', 'Cancelling 9 with 3 ignores that 9 is subtracted, not multiplied by x². Factor the numerator before cancelling.'),
          d('x − 9', 'Cancelling one x from x² across subtraction is invalid. Factor x² − 9 as a difference of two squares first.'),
        ],
        'Factor the numerator: (x − 3)(x + 3) / (x + 3). Cancel the common factor (x + 3) to leave x − 3.',
        'Factor x² − 9 using difference of two squares before cancelling.',
      ),
      q(
        'Simplify (x² + 5x + 6) / (x + 2), where x ≠ −2.',
        'x + 3',
        [
          d('x + 4', 'Subtracting 2 from 6 treats cancellation as subtraction instead of division of factors. Factor the trinomial first.'),
          d('x + 2', 'The denominator (x + 2) cancels with the matching (x + 2) factor in the numerator, leaving the other factor.'),
          d('x² + 5x + 3', 'Dividing only 6 by 2 cancels across addition. Factorise the entire numerator as (x + 2)(x + 3) first.'),
        ],
        'Factorise the numerator: (x + 2)(x + 3) / (x + 2). Cancelling (x + 2) leaves x + 3.',
        'Find two numbers that multiply to 6 and add to 5 to factorise the numerator.',
        true,
      ),
      q(
        'A learner cancels x in (x + 6) / x to get 6. Why is this invalid?',
        'Only common factors may cancel; testing x = 2 gives 8/2 = 4, not 6',
        [
          d('Because cancelling x should leave 1 + 6 = 7 instead', 'While (x + 6)/x equals 1 + 6/x, the 6 is still divided by x—so it does not equal 7 for x = 2.'),
          d('Because algebraic fractions can never be simplified', 'Algebraic fractions simplify cleanly whenever numerator and denominator share a common factor, such as 2x/x = 2.'),
          d('Because x + 6 must be squared before dividing by x', 'Squaring changes the value of the expression; the real issue is cancelling a term that is added rather than multiplied.'),
        ],
        'In (x + 6)/x, x is added to 6 in the numerator, not a factor of the whole numerator. Testing x = 2 gives (2 + 6)/2 = 4 ≠ 6.',
        'Substitute a simple number like x = 2 to test whether the fraction really equals 6.',
        true,
      ),
    ],
  ),

  // =========================================================================
  // TOPIC 2: ALGEBRAIC EQUATIONS (6 Grade 9 skills)
  // =========================================================================
  lesson(
    'G9.EQN.MULTI_STEP',
    'Grade 9',
    'EQN-LIN',
    'Solving linear equations',
    'By the end of this lesson, you should be able to solve linear equations with variables on one or both sides and verify solutions by substitution.',
    'An equation states that two expressions are equal. Keep both sides balanced by applying the exact same inverse operation to both sides until the variable stands alone. When the variable appears on both sides, collect variable terms on one side and constants on the other, then check your answer in the original equation.',
    'Solve 7x − 4 = 3x + 12.\n1. Subtract 3x from both sides: 4x − 4 = 12.\n2. Add 4 to both sides: 4x = 16.\n3. Divide both sides by 4: x = 4.\n4. Check: 7(4) − 4 = 24 and 3(4) + 12 = 24.',
    'Never change a term on one side without performing the exact same operation on the other side.',
    [
      q(
        'Solve 5x − 8 = 17.',
        'x = 5',
        [
          d('x = 9/5', 'Subtracting 8 from 17 instead of adding 8 uses the same operation rather than its inverse. Add 8 to both sides first.'),
          d('x = 25', 'Adding 8 gives 5x = 25, but the final step of dividing both sides by 5 was left undone.'),
          d('x = 20', 'Subtracting 5 from 25 instead of dividing by 5 misidentifies the inverse of multiplying by 5.'),
        ],
        'Add 8 to both sides: 5x = 25. Divide both sides by 5: x = 5. Check: 5(5) − 8 = 17.',
        'Undo subtracting 8 first, then undo multiplying by 5.',
      ),
      q(
        'Solve 7x − 4 = 3x + 12.',
        'x = 4',
        [
          d('x = 2', 'Computing 12 − 4 = 8 subtracted 4 instead of adding 4 to undo −4. Add 4 to both sides to get 4x = 16.'),
          d('x = 8/5', 'Adding 7x + 3x = 10x combined terms across the equals sign without using an inverse operation. Subtract 3x from both sides.'),
          d('x = 16', 'After finding 4x = 16, remember to divide both sides by the coefficient 4.'),
        ],
        'Subtract 3x from both sides: 4x − 4 = 12. Add 4: 4x = 16. Divide by 4: x = 4.',
        'Collect the x-terms on the left by subtracting 3x, and constants on the right by adding 4.',
      ),
      q(
        'Solve 9 − 2x = 19.',
        'x = −5',
        [
          d('x = 5', 'After subtracting 9, the left side is −2x, not +2x. Dividing +10 by −2 gives a negative result.'),
          d('x = −14', 'Adding 9 to 19 instead of subtracting 9 ignores that 9 is positive. Undo +9 by subtracting 9 from both sides.'),
          d('x = 14', 'This added 9 to 19 and dropped the negative sign on −2x. Subtract 9 first, then divide by −2.'),
        ],
        'Subtract 9 from both sides: −2x = 10. Divide by −2: x = −5. Check: 9 − 2(−5) = 9 + 10 = 19.',
        'Keep the negative sign attached to 2x after subtracting 9 from both sides.',
        true,
      ),
      q(
        'A learner solves 3x + 6 = 15 by dividing 3x by 3 and leaving +6 unchanged to get x + 6 = 5. What is wrong?',
        'Dividing by 3 must apply to every term on both sides, or subtract 6 first',
        [
          d('You can never divide an equation by 3', 'Dividing an entire equation by 3 is valid if every term is divided: x + 2 = 5, which gives x = 3.'),
          d('The right-hand side 15 should have been multiplied by 3 instead', 'To undo multiplication by 3, both sides are divided by 3, not multiplied.'),
          d('The learner should add 6 to 15 before dividing by 3', 'The inverse of +6 is subtracting 6, which gives 3x = 9 and x = 3.'),
        ],
        'Dividing both sides by 3 must divide +6 by 3 as well: (3x + 6)/3 = 15/3 gives x + 2 = 5, so x = 3.',
        'Check whether every term on the left-hand side was divided by 3.',
        true,
      ),
    ],
  ),

  lesson(
    'G9.EQN.BRACKETS',
    'Grade 9',
    'EQN-BRAC',
    'Solving linear equations with brackets',
    'By the end of this lesson, you should be able to expand brackets accurately and solve the resulting linear equation.',
    'Expand brackets using the distributive law (paying special attention to negative signs in front of brackets), simplify like terms on each side, and then solve the linear equation using inverse operations. Always check your value in the original bracketed equation.',
    'Solve 4(x − 1) = 2(x + 5).\n1. Expand both sides: 4x − 4 = 2x + 10.\n2. Subtract 2x: 2x − 4 = 10.\n3. Add 4: 2x = 14.\n4. Divide by 2: x = 7.\n5. Check: 4(6) = 24 and 2(12) = 24.',
    'In 5 − 2(x − 3) = 1, do not subtract 5 − 2 first: multiply −2 into the bracket before combining with 5.',
    [
      q(
        'Solve 3(x + 4) = 27.',
        'x = 5',
        [
          d('x = 23/3', 'Expanding 3(x + 4) as 3x + 4 forgot to multiply 4 by 3. Either distribute to 3x + 12 or divide both sides by 3 first.'),
          d('x = 13', 'Adding 4 to 9 instead of subtracting 4 reverses the inverse operation after dividing by 3.'),
          d('x = 15', 'Subtracting 12 from 27 gives 3x = 15, which still needs to be divided by 3.'),
        ],
        'Divide both sides by 3: x + 4 = 9, so x = 5. (Or 3x + 12 = 27 → 3x = 15 → x = 5.)',
        'Either expand 3(x + 4) completely or divide both sides by 3 first.',
      ),
      q(
        'Solve 2(x − 3) + 5 = 11.',
        'x = 6',
        [
          d('x = 9/2', 'Expanding 2(x − 3) as 2x − 3 forgot to multiply −3 by 2. Distribute 2 to both terms inside the bracket.'),
          d('x = 5', 'Combining −6 + 5 as +1 instead of −1 leads to 2x + 1 = 11. Check −6 + 5 carefully.'),
          d('x = 0', 'Writing 2x − 6 + 5 = 11 as 2x − 11 = 11 misread −6 + 5 as −11.'),
        ],
        'Expand: 2x − 6 + 5 = 11 → 2x − 1 = 11 → 2x = 12 → x = 6. Check: 2(3) + 5 = 11.',
        'Expand 2(x − 3) first, then combine the constants on the left.',
      ),
      q(
        'Solve 4(x − 1) = 2(x + 5).',
        'x = 7',
        [
          d('x = 3', 'Writing 4x − 1 = 2x + 5 failed to distribute 4 to −1 and 2 to +5. Multiply each bracket completely.'),
          d('x = 11/2', 'Distributing only the right side (4x − 1 = 2x + 10) missed multiplying 4 × (−1).'),
          d('x = 2', 'Combining 4x + 2x = 6x added across the equals sign instead of subtracting 2x from both sides.'),
        ],
        'Expand both sides: 4x − 4 = 2x + 10. Subtract 2x: 2x − 4 = 10. Add 4: 2x = 14 → x = 7.',
        'Expand both brackets completely before collecting x-terms on one side.',
        true,
      ),
      q(
        'Solve 5 − 2(x − 3) = 1.',
        'x = 5',
        [
          d('x = 10/3', 'Doing 5 − 2 = 3 first gives 3(x − 3) = 1, violating BODMAS. Multiplication by −2 happens before subtracting from 5.'),
          d('x = −1', 'Expanding −2(x − 3) as −2x − 6 missed that −2 × (−3) = +6. Watch the double negative.'),
          d('x = −5', 'After reaching −2x = −10, dividing two negatives gives a positive answer, not negative.'),
        ],
        'Expand −2(x − 3) = −2x + 6: 5 − 2x + 6 = 1 → 11 − 2x = 1 → −2x = −10 → x = 5.',
        'Do not compute 5 − 2 first; distribute −2 across (x − 3) first.',
        true,
      ),
    ],
  ),

  lesson(
    'G9.EQN.FRACTIONS',
    'Grade 9',
    'EQN-FRAC',
    'Solving linear equations with fractions',
    'By the end of this lesson, you should be able to clear numerical denominators using the lowest common denominator (LCD) and solve fractional linear equations.',
    'To remove fractions from an equation, find the lowest common denominator (LCD) of all fractions and multiply EVERY term on BOTH sides—including whole-number terms—by the LCD. Then solve the resulting integer equation and verify by substituting back.',
    'Solve x/2 + x/3 = 10.\n1. LCD of 2 and 3 is 6.\n2. Multiply every term by 6: 6(x/2) + 6(x/3) = 6(10).\n3. Simplify: 3x + 2x = 60 → 5x = 60.\n4. Divide by 5: x = 12.\n5. Check: 12/2 + 12/3 = 6 + 4 = 10.',
    'Never multiply only the fraction terms by the LCD: integer terms on both sides must also be multiplied by the LCD.',
    [
      q(
        'Solve x/4 + 3 = 8.',
        'x = 20',
        [
          d('x = 44', 'Adding 3 to 8 instead of subtracting 3 reverses the inverse operation before multiplying by 4.'),
          d('x = 29', 'Multiplying 4 × 8 = 32 but leaving +3 unmultiplied forgets that multiplying by 4 affects every term.'),
          d('x = 5/4', 'Dividing 5 by 4 instead of multiplying by 4 applies the wrong inverse for x ÷ 4.'),
        ],
        'Subtract 3 from both sides: x/4 = 5. Multiply both sides by 4: x = 20.',
        'Isolate x/4 first by subtracting 3, or multiply every single term by 4.',
      ),
      q(
        'Solve (x − 2) / 3 = 4.',
        'x = 14',
        [
          d('x = 10', 'Subtracting 2 from 12 instead of adding 2 reverses the inverse needed to undo −2.'),
          d('x = 6', 'Adding 2 before multiplying by 3 treats −2 as outside the fraction bar. The entire numerator x − 2 is divided by 3.'),
          d('x = 18', 'Adding 2 to 4 first and then multiplying by 3 ignores that division by 3 wraps the whole numerator.'),
        ],
        'Multiply both sides by 3: x − 2 = 12. Add 2 to both sides: x = 14. Check: (14 − 2)/3 = 4.',
        'Clear the denominator 3 first by multiplying both sides by 3.',
      ),
      q(
        'Solve x/2 + x/3 = 10.',
        'x = 12',
        [
          d('x = 25', 'Adding denominators to write 2x/5 = 10 misadds fractions. Find the LCD 6 and multiply every term by 6.'),
          d('x = 2', 'Multiplying the left side by 6 to get 5x = 10 forgot to multiply the right-hand side 10 by 6 as well.'),
          d('x = 60', 'After clearing denominators to get 5x = 60, remember to divide both sides by 5.'),
        ],
        'Multiply every term by LCD 6: 3x + 2x = 60 → 5x = 60 → x = 12. Check: 6 + 4 = 10.',
        'Multiply all three terms in the equation by the LCD of 2 and 3.',
        true,
      ),
      q(
        'To clear denominators in x/3 + 2 = x/2, what must be multiplied by the LCD 6?',
        'Every term on both sides, giving 2x + 12 = 3x and x = 12',
        [
          d('Only the fraction terms x/3 and x/2, giving 2x + 2 = 3x', 'Leaving +2 unmultiplied breaks equality because only parts of the left side were scaled by 6.'),
          d('Only the left side of the equation, giving 2x + 12 = x/2', 'Multiplying only one side destroys balance; both sides must be multiplied by 6.'),
          d('Only the denominators, giving x/18 + 2 = x/12', 'Multiplying denominators makes fractions smaller instead of clearing them; multiply numerators (each term) by 6.'),
        ],
        'Multiplying every term by 6 gives 6(x/3) + 6(2) = 6(x/2) → 2x + 12 = 3x → x = 12. Check: 4 + 2 = 6.',
        'Keep the equation balanced by scaling every single term—including the constant 2.',
        true,
      ),
    ],
  ),

  lesson(
    'G9.EQN.ZERO_PRODUCT',
    'Grade 9',
    'EQN-ZERO',
    'Using the zero-product principle',
    'By the end of this lesson, you should be able to solve equations written as a product of factors equal to zero.',
    'The zero-product principle says that if A × B = 0, then A = 0 or B = 0 (or both). Set each variable factor equal to zero and solve the resulting linear equations separately. This principle ONLY works when the other side of the equation is 0.',
    'Solve (2x − 6)(x + 5) = 0.\n1. Set first factor to 0: 2x − 6 = 0 → 2x = 6 → x = 3.\n2. Set second factor to 0: x + 5 = 0 → x = −5.\n3. Solutions: x = 3 or x = −5.',
    'Do not read off the numbers inside the brackets with the same sign: (x + 5) = 0 gives x = −5, not +5.',
    [
      q(
        'Solve (x − 4)(x + 7) = 0.',
        'x = 4 or x = −7',
        [
          d('x = −4 or x = 7', 'Reading the signs directly from the brackets reverses both solutions. Solve x − 4 = 0 and x + 7 = 0.'),
          d('x = 4 or x = 7', 'The factor x + 7 equals 0 when x = −7, not +7. Substitute 7 into (7 + 7) to see it is 14, not 0.'),
          d('x = 28', 'Multiplying 4 × 7 ignores the zero-product principle. Set each factor individually equal to zero.'),
        ],
        'Set each factor to zero: x − 4 = 0 gives x = 4, and x + 7 = 0 gives x = −7.',
        'Set each bracket equal to 0 and solve two short linear equations.',
      ),
      q(
        'Solve x(x − 9) = 0.',
        'x = 0 or x = 9',
        [
          d('x = 9 only', 'Forgetting the standalone factor x drops a valid solution. When x = 0, 0(−9) = 0 also satisfies the equation.'),
          d('x = 0 or x = −9', 'Check x − 9 = 0 by adding 9 to both sides: the second solution is +9, not −9.'),
          d('x = 1 or x = 9', 'A standalone factor x equals 0 when x = 0, not x = 1. Test 1(1 − 9) = −8 ≠ 0.'),
        ],
        'The two factors are x and (x − 9). Setting each to zero yields x = 0 or x = 9.',
        'There are two factors multiplying to 0, including the x outside the bracket.',
      ),
      q(
        'Solve (2x − 6)(x + 5) = 0.',
        'x = 3 or x = −5',
        [
          d('x = 6 or x = −5', 'In 2x − 6 = 0, adding 6 gives 2x = 6; remember to divide by 2 as well.'),
          d('x = −3 or x = 5', 'Both signs were inverted. Test x = −3 in 2(−3) − 6 = −12 ≠ 0.'),
          d('x = 3 or x = 5', 'Setting x + 5 = 0 gives x = −5, not +5. Check the second bracket carefully.'),
        ],
        '2x − 6 = 0 → x = 3, and x + 5 = 0 → x = −5.',
        'Solve 2x − 6 = 0 carefully and don’t forget to divide by 2.',
        true,
      ),
      q(
        'A learner solves (x − 2)(x + 1) = 6 by setting x − 2 = 6 or x + 1 = 6. Why does that fail?',
        'The zero-product principle only works when the product equals 0, not 6',
        [
          d('Because 6 is positive, so each factor should equal −6 instead', 'Setting factors to −6 fails for the same reason: infinitely many pairs multiply to 6, not only 6 × 1.'),
          d('Because quadratic equations can only ever have one solution', 'Quadratic equations often have two solutions; the issue is applying a zero-only property to 6.'),
          d('Because (x − 2)(x + 1) cannot be expanded', 'You must expand to x² − x − 2 = 6, rewrite as x² − x − 8 = 0, and only factorise once the right side is 0.'),
        ],
        'Two numbers can multiply to 6 without either being 6 (for example 2 × 3 = 6). Only 0 guarantees that at least one factor must be 0.',
        'Think about whether two factors multiplying to 6 must force one of them to equal 6.',
        true,
      ),
    ],
  ),

  lesson(
    'G9.EQN.FACTORISED',
    'Grade 9',
    'EQN-FACT',
    'Solving equations by factorisation',
    'By the end of this lesson, you should be able to rearrange a quadratic equation to equal zero, factorise it, and find all solutions.',
    'To solve a quadratic equation by factorisation: (1) move all terms to one side so the other side is 0, (2) factorise completely using HCF, DOTS or trinomial factorisation, and (3) apply the zero-product principle. Never divide both sides by the variable x, as doing so deletes the solution x = 0.',
    'Solve x² + 6x + 8 = 0.\n1. Right-hand side is already 0.\n2. Factorise: (x + 2)(x + 4) = 0.\n3. Zero-product principle: x + 2 = 0 or x + 4 = 0.\n4. Solutions: x = −2 or x = −4.',
    'Do not divide an equation like x² = 7x by x—rearrange to x² − 7x = 0 and factorise so x = 0 is not lost.',
    [
      q(
        'Solve x² − 5x = 0.',
        'x = 0 or x = 5',
        [
          d('x = 5 only', 'Dividing both sides by x loses the solution x = 0. Factorise as x(x − 5) = 0 to keep both roots.'),
          d('x = 0 or x = −5', 'Check x − 5 = 0: adding 5 to both sides gives +5, not −5.'),
          d('x = 5 or x = −5', 'Testing x = −5 gives (−5)² − 5(−5) = 25 + 25 = 50 ≠ 0. This is HCF factorisation, not DOTS.'),
        ],
        'Factor out the common factor x: x(x − 5) = 0, so x = 0 or x = 5.',
        'Take out the common factor x first, then set each factor to 0.',
      ),
      q(
        'Solve x² − 16 = 0.',
        'x = 4 or x = −4',
        [
          d('x = 4 only', 'Taking only the positive square root misses that (−4)² − 16 = 16 − 16 = 0 as well. Factorise using DOTS.'),
          d('x = 8 or x = −8', 'Halving 16 gives 8 instead of √16 = 4. Check that 8² = 64 ≠ 16.'),
          d('x = 16 or x = −16', 'Remember to take the square root of 16 when factoring x² − 4² = 0.'),
        ],
        'Factorise via DOTS: (x − 4)(x + 4) = 0, giving x = 4 or x = −4.',
        'Factorise x² − 16 as a difference of two squares to see both solutions.',
      ),
      q(
        'Solve x² + 6x + 8 = 0.',
        'x = −2 or x = −4',
        [
          d('x = 2 or x = 4', 'The factors are (x + 2)(x + 4) = 0, so setting each bracket to 0 makes both solutions negative.'),
          d('x = −1 or x = −8', '1 × 8 = 8, but 1 + 8 = 9 instead of 6. Check the factor pair of 8 that sums to 6.'),
          d('x = 2 or x = −4', '(x − 2)(x + 4) expands to x² + 2x − 8, not x² + 6x + 8.'),
        ],
        'Factorise: (x + 2)(x + 4) = 0. Setting each factor to zero gives x = −2 or x = −4.',
        'Find two factors of +8 that add to +6, then set each bracket to 0.',
        true,
      ),
      q(
        'A learner solves x² = 7x by dividing both sides by x to get only x = 7. What was lost?',
        'Dividing by x loses the valid solution x = 0; factorise x(x − 7) = 0 instead',
        [
          d('The negative solution x = −7 was lost', 'Testing x = −7 gives (−7)² = 49 while 7(−7) = −49, so −7 is not a solution.'),
          d('Nothing was lost because x = 7 is the only value that satisfies x² = 7x', 'Test x = 0: 0² = 0 and 7(0) = 0, so 0 is a genuine second solution.'),
          d('The solution x = 1 was lost because x ÷ x = 1', 'Test x = 1: 1² = 1 whereas 7(1) = 7, so 1 does not satisfy the equation.'),
        ],
        'Dividing by a variable is invalid when that variable could be 0. Rearranging to x² − 7x = 0 → x(x − 7) = 0 preserves x = 0 and x = 7.',
        'Rearrange the equation so one side is 0 and test whether 0 works in x² = 7x.',
        true,
      ),
    ],
  ),

  lesson(
    'G9.EQN.EXPONENTIAL',
    'Grade 9',
    'EQN-EXP',
    'Solving simple exponential equations',
    'By the end of this lesson, you should be able to solve simple exponential equations by expressing both sides with the same base and equating exponents.',
    'In an exponential equation, the unknown appears in the exponent (such as 2ˣ = 32). Express both sides as powers of the same positive base (other than 1). Once aᵐ = aⁿ, their exponents must be equal: m = n. Remember also that a⁰ = 1 for any non-zero base a.',
    'Solve 3^(x + 1) = 27.\n1. Rewrite 27 with base 3: 27 = 3³.\n2. Equation becomes 3^(x + 1) = 3³.\n3. Equate exponents: x + 1 = 3.\n4. Solve: x = 2.',
    'Never divide by the base in an exponential equation: 2ˣ = 16 means 2ˣ = 2⁴ (so x = 4), NOT x = 16 ÷ 2.',
    [
      q(
        'Solve 2ˣ = 32.',
        'x = 5',
        [
          d('x = 16', 'Dividing 32 by 2 treats 2ˣ as 2x. Count how many factors of 2 multiply together to make 32.'),
          d('x = 4', '2⁴ equals 16, which is one factor of 2 short of 32. Multiply by 2 once more.'),
          d('x = 6', '2⁶ equals 64, which is one factor of 2 too many. List the powers of 2 carefully.'),
        ],
        'Write 32 as a power of 2: 2 × 2 × 2 × 2 × 2 = 2⁵. Thus 2ˣ = 2⁵, so x = 5.',
        'Rewrite 32 as a power of base 2.',
      ),
      q(
        'Solve 3^(x + 1) = 27.',
        'x = 2',
        [
          d('x = 3', '27 = 3³ gives x + 1 = 3, not x = 3. Remember to subtract 1 from both sides to isolate x.'),
          d('x = 8', 'Dividing 27 by 3 gives 9 and subtracting 1 gives 8, treating the power as 3(x + 1). Use 27 = 3³ instead.'),
          d('x = 4', 'Adding 1 to 3 instead of subtracting 1 reverses the inverse step when solving x + 1 = 3.'),
        ],
        'Since 27 = 3³, we have 3^(x + 1) = 3³, so x + 1 = 3 and x = 2.',
        'Express 27 as a power of 3, then set the two exponents equal.',
      ),
      q(
        'Solve 5^(2x) = 1.',
        'x = 0',
        [
          d('x = 1/2', 'If x = 1/2, then 2x = 1 and 5¹ = 5 ≠ 1. Recall which exponent makes a non-zero base equal 1.'),
          d('x = 1/10', 'Dividing 1 by 10 treats 5^(2x) as 5 × 2x. Rewrite 1 as 5⁰ instead.'),
          d('x = −1', 'If x = −1, then 5⁻² = 1/25, not 1. Use the zero-exponent law 5⁰ = 1.'),
        ],
        'Because 5⁰ = 1, the equation becomes 5^(2x) = 5⁰, so 2x = 0 and x = 0.',
        'Write 1 as a power of 5 using the zero-exponent law.',
        true,
      ),
      q(
        'A learner solves 2ˣ = 16 by writing x = 16 ÷ 2 = 8. What is the correct method?',
        'Rewrite 16 as 2⁴ so the bases match, then equate exponents to get x = 4',
        [
          d('Take the square root of 16 to get x = 4', 'Taking √16 happens to give 4 here, but fails in general (for example 2ˣ = 32 is not √32). Matching bases always works.'),
          d('Subtract 2 from 16 to get x = 14', 'Subtraction does not undo an exponent; both sides need a matching base.'),
          d('Divide 16 by 4 to get x = 4 because 2² = 4', 'Dividing by 4 is not a general exponential method; rewrite 16 directly as a power of 2.'),
        ],
        '2ˣ is repeated multiplication, not 2 × x. Writing 16 = 2⁴ gives 2ˣ = 2⁴, so x = 4.',
        'Explain how 2ˣ differs from 2x and write 16 as a power of 2.',
        true,
      ),
    ],
  ),

  // =========================================================================
  // TOPIC 3: FUNCTIONS AND RELATIONSHIPS (3 Grade 9 skills)
  // =========================================================================
  lesson(
    'G9.FUNC.INPUT_OUTPUT',
    'Grade 9',
    'FUNC-IO',
    'Determining inputs and outputs of a function',
    'By the end of this lesson, you should be able to calculate output values from inputs and solve for input values from given outputs using flow diagrams, tables and formulae.',
    'A function rule maps each input value (usually x) to a single output value (usually y). To find an output, substitute the input into the rule. To find a missing input from a known output, substitute for y and solve the equation—or reverse the flow diagram operations in reverse order.',
    'Given y = 3x + 2, find the input when y = 20.\n1. Substitute y = 20: 20 = 3x + 2.\n2. Subtract 2: 18 = 3x.\n3. Divide by 3: x = 6.\n4. Check: 3(6) + 2 = 20.',
    'Do not substitute a given output value into x: always check whether the given number is the input or the output.',
    [
      q(
        'For the rule y = 4x − 3, what is the output when the input is x = 5?',
        '17',
        [
          d('23', 'Adding 3 instead of subtracting 3 gives 20 + 3 = 23. Follow the minus sign in 4x − 3.'),
          d('8', 'Computing 4(5 − 3) puts brackets around x − 3 that are not in the rule. Multiply 4 × 5 before subtracting 3.'),
          d('2', 'Solving 4x − 3 = 5 treats 5 as the output instead of the input. Substitute 5 directly for x.'),
        ],
        'Substitute x = 5 into y = 4x − 3: y = 4(5) − 3 = 20 − 3 = 17.',
        'Replace x with 5 and follow the order of operations.',
      ),
      q(
        'For the rule y = 3x + 2, what input x gives an output of y = 20?',
        'x = 6',
        [
          d('x = 62', 'Computing 3(20) + 2 substituted the output 20 for the input x. Solve 3x + 2 = 20 instead.'),
          d('x = 22/3', 'Adding 2 to 20 instead of subtracting 2 reverses the inverse step when isolating 3x.'),
          d('x = 18', 'Subtracting 2 gives 3x = 18, but the final step of dividing by 3 was omitted.'),
        ],
        'Set 3x + 2 = 20. Subtract 2: 3x = 18. Divide by 3: x = 6.',
        'Put 20 in place of y and undo +2, then undo ×3.',
      ),
      q(
        'A flow diagram multiplies an input by −2 and then adds 7. What is the output for input −3?',
        '13',
        [
          d('1', 'Multiplying (−2)(−3) gives +6, not −6. Two negative factors produce a positive intermediate value before adding 7.'),
          d('−8', 'Adding 7 to −3 first and then multiplying by −2 applies the flow diagram steps in the wrong order.'),
          d('−13', 'Negating the final sum misses that (−2)(−3) = +6 and 6 + 7 is positive.'),
        ],
        'Step 1: (−3) × (−2) = 6. Step 2: 6 + 7 = 13.',
        'Follow the two operations in exact order and watch the double negative.',
        true,
      ),
      q(
        'Given y = 2x − 5 and y = 11, a learner computes 2(11) − 5 = 17. What error occurred?',
        'They substituted the output 11 for the input x instead of solving 2x − 5 = 11',
        [
          d('They subtracted 5 instead of adding 5 after multiplying 2 by 11', 'Even with +5, 11 should never replace x because 11 is given as the output y.'),
          d('They should have divided 11 by 2 and then subtracted 5', 'To reverse 2x − 5 = 11, undo subtracting 5 first (11 + 5 = 16), then divide by 2 to get x = 8.'),
          d('The calculation is actually correct because y and x are interchangeable', 'Input x and output y play different roles in y = 2x − 5: at x = 17, y = 29 ≠ 11.'),
        ],
        'Since y = 11 is the output, set 2x − 5 = 11 → 2x = 16 → x = 8. Putting 11 into x swaps input and output.',
        'Check which variable 11 was assigned to in the problem statement.',
        true,
      ),
    ],
  ),

  lesson(
    'G9.FUNC.RULE_FROM_TABLE',
    'Grade 9',
    'FUNC-RULE',
    'Determining a functional rule from a table',
    'By the end of this lesson, you should be able to derive and verify an algebraic rule from an input-output table or flow diagram.',
    'When inputs increase by 1 and outputs change by a constant step m, the rule is linear: y = mx + c. Find m from the constant change in y per +1 change in x, then substitute one pair (x, y) to find c. Always verify your formula against at least two other pairs in the table, and check for non-linear rules like y = x² when differences are not constant.',
    'Table: (1, 5), (2, 8), (3, 11), (4, 14).\n1. Constant step in y per +1 in x is +3, so y = 3x + c.\n2. At x = 1, y = 5: 3(1) + c = 5 → c = 2.\n3. Rule: y = 3x + 2.\n4. Check at x = 4: 3(4) + 2 = 14.',
    'Never trust a rule tested on only one row of a table: infinitely many rules pass through a single pair.',
    [
      q(
        'A table has (x, y) pairs (1, 5), (2, 8), (3, 11), (4, 14). Which rule fits every pair?',
        'y = 3x + 2',
        [
          d('y = 3x + 5', 'Using the first output 5 as c gives 3(1) + 5 = 8 instead of 5. Substitute (1, 5) into y = 3x + c to find c.'),
          d('y = 5x', 'This works only for the first pair (1, 5); at x = 2 it gives 10 instead of 8. Check every row in the table.'),
          d('y = 2x + 3', 'At x = 2 this produces 7 instead of 8. Notice y increases by 3—not 2—each time x increases by 1.'),
        ],
        'y increases by 3 for each +1 in x, so y = 3x + c. At x = 1: 3(1) + c = 5 → c = 2. Check x = 4: 3(4) + 2 = 14.',
        'Find how much y increases each time x grows by 1, then test at x = 1.',
      ),
      q(
        'A table has (x, y) pairs (0, 4), (1, 2), (2, 0), (3, −2). Which formula matches the table?',
        'y = −2x + 4',
        [
          d('y = 2x + 4', 'With +2x the outputs increase (4, 6, 8) rather than decrease. Notice y drops by 2 each step.'),
          d('y = −2x − 4', 'At x = 0 this gives −4 instead of +4. The output at x = 0 directly gives the constant +4.'),
          d('y = 4x − 2', 'Swapping the step (−2) and the starting value at x = 0 (+4) gives −2 at x = 0 instead of 4.'),
        ],
        'Each +1 in x changes y by −2, and at x = 0, y = 4. Thus y = −2x + 4.',
        'Check both the direction of change in y and the value of y when x = 0.',
      ),
      q(
        'A table has (x, y) pairs (1, 1), (2, 4), (3, 9), (4, 16). Which rule describes this relationship?',
        'y = x²',
        [
          d('y = 2x', 'At x = 1, 2(1) = 2 ≠ 1, and at x = 3, 2(3) = 6 ≠ 9. Notice the differences (+3, +5, +7) are not constant.'),
          d('y = 3x − 2', 'This matches (1, 1) and (2, 4) but gives 3(3) − 2 = 7 instead of 9 at x = 3. Check all four rows.'),
          d('y = 4x', '4(1) = 4 ≠ 1 and 4(2) = 8 ≠ 4. Look at how each output compares with multiplying x by itself.'),
        ],
        'Each output is the square of its input: 1² = 1, 2² = 4, 3² = 9 and 4² = 16, so y = x².',
        'Check whether the differences between outputs are constant or growing, and compare y to x × x.',
        true,
      ),
      q(
        'For pairs (1, 6), (2, 10), (3, 14), why is y = 6x not the rule even though it works at x = 1?',
        'At x = 2, 6(2) = 12 instead of 10; the constant step +4 gives y = 4x + 2',
        [
          d('Because linear rules can never have a zero constant term', 'Direct-proportion rules like y = 6x are valid linear rules when every row matches; here row 2 fails.'),
          d('Because the multiplier must always be smaller than 5', 'Multipliers can be any real number; the coefficient is 4 specifically because y increases by 4 per step.'),
          d('Because y = 6x fails at x = 1 as well', 'At x = 1, 6(1) = 6 does match row 1, which is exactly why you must verify a rule on multiple rows.'),
        ],
        'Testing x = 2 in y = 6x yields 12 ≠ 10. The constant difference is +4, and 4(1) + 2 = 6, giving y = 4x + 2.',
        'Test the proposed formula on x = 2 and x = 3, not just x = 1.',
        true,
      ),
    ],
  ),

  lesson(
    'G9.FUNC.EQUIVALENT_FORMS',
    'Grade 9',
    'FUNC-EQUIV',
    'Equivalent representations of a relationship',
    'By the end of this lesson, you should be able to translate between verbal rules, flow diagrams, tables, formulae and graphs and justify when two representations are equivalent.',
    'The same mathematical relationship can be shown in words, a flow diagram, an input-output table, an algebraic formula or a graph on the Cartesian plane. Two representations are equivalent if and only if they produce the exact same output y for every input x.',
    'Check whether the verbal rule “double the input and add 3”, the formula y = 2x + 3, and points (0, 3) and (2, 7) are equivalent.\n1. Verbal → formula: 2x + 3.\n2. At x = 0: y = 3 → (0, 3).\n3. At x = 2: y = 7 → (2, 7).\n4. At x = 4: y = 11 → (4, 11). All match.',
    'Do not judge equivalence from one shared number in two formulas or graphs: verify at least two ordered pairs across forms.',
    [
      q(
        'Which formula matches the verbal rule “double the input and subtract 5”?',
        'y = 2x − 5',
        [
          d('y = 2(x − 5)', 'Brackets subtract 5 first and then double the result (2x − 10). The verbal rule doubles x before subtracting 5.'),
          d('y = 5 − 2x', '“Subtract 5” means take 5 away from 2x, not take 2x away from 5. Subtraction order matters.'),
          d('y = x² − 5', '“Double” means multiply by 2 (2x), whereas squaring raises x to the exponent 2.'),
        ],
        'Doubling input x gives 2x; subtracting 5 gives y = 2x − 5.',
        'Translate “double the input” first, then apply “subtract 5” to that result.',
      ),
      q(
        'Which ordered pair lies on the relationship y = 3x − 4?',
        '(2, 2)',
        [
          d('(2, 10)', 'Evaluating 3(2) + 4 adds 4 instead of subtracting 4. Check the minus sign in 3x − 4.'),
          d('(3, 4)', 'The numbers 3 and 4 appear in the formula, yet at x = 3 the formula gives 3(3) − 4 = 5, not 4.'),
          d('(0, 4)', 'At x = 0, y = 3(0) − 4 = −4, not +4. Keep the negative sign on the constant term.'),
        ],
        'Substitute x = 2: y = 3(2) − 4 = 6 − 4 = 2, so (2, 2) satisfies the equation.',
        'Substitute the x-value of each ordered pair into 3x − 4 and check whether it equals y.',
      ),
      q(
        'A straight-line graph passes through (0, 3) and (2, 7). Which ordered pair also belongs to the same linear relationship?',
        '(4, 11)',
        [
          d('(4, 10)', 'From x = 0 to x = 2, y rises by 4 (rate +2 per unit of x). Rising another 2 units in x adds 4 to 7, giving 11, not 10.'),
          d('(4, 14)', 'Doubling both coordinates of (2, 7) assumes the line passes through (0, 0). Here the y-value at x = 0 is 3.'),
          d('(4, 9)', 'Adding +2 once instead of +2 for each of the two x-steps from 2 to 4 undercounts the rise.'),
        ],
        'Between (0, 3) and (2, 7), y increases by 4 over 2 units of x (+2 per unit), so y = 2x + 3. At x = 4, y = 2(4) + 3 = 11.',
        'Find the rule y = mx + c from the two given points, then evaluate at x = 4.',
        true,
      ),
      q(
        'How can you prove a table and an equation represent the same linear relationship?',
        'Substitute each table input into the equation and confirm every output matches',
        [
          d('Check that the first row of the table matches and stop there', 'Different linear equations can cross at one shared point; matching one row never proves equivalence.'),
          d('Confirm that the largest number in the table appears as a coefficient in the equation', 'Coefficients describe rate of change and intercept, not the maximum entry listed in a finite table.'),
          d('Verify that both the table and the equation use the letters x and y', 'Variable names alone do not show equivalence—two completely different rules can both use x and y.'),
        ],
        'Two representations are equivalent when they define the exact same input-output mapping across every pair.',
        'Think about what must be true for every (x, y) row in the table when tested in the equation.',
        true,
      ),
    ],
  ),

  // =========================================================================
  // GRADE 8 TERM 2 BRIDGES (5 targeted prerequisite bridge lessons)
  // =========================================================================
  lesson(
    'G8-ALG-LANGUAGE-TERMS',
    'Grade 8',
    'G8-ALG-LANG',
    'Grade 8 bridge: algebraic language and terms',
    'By the end of this bridge, you should be able to identify variables, coefficients and constants and translate simple phrases into algebraic expressions.',
    'In algebra, a letter such as m or x stands for a variable number. Writing 2n means 2 × n (with coefficient 2), and writing p alone means 1p (coefficient 1). This foundation supports Grade 9 algebraic language and polynomials.',
    'Translate “three more than twice a number n”.\n1. Twice a number n is 2n.\n2. Three more means add 3.\n3. Expression: 2n + 3.',
    'Do not confuse 4x (meaning 4 × x) with x⁴ (meaning x × x × x × x).',
    [
      q(
        'In the expression 9m + 4, which symbol is the variable?',
        'm',
        [
          d('9', '9 is the coefficient multiplying m, not the variable itself. Look for the letter representing an unknown value.'),
          d('4', '4 is a fixed constant term whose value never varies. The variable is the letter symbol.'),
          d('+', '+ is an operation symbol joining two terms, not a variable representing a number.'),
        ],
        'The letter m can take different numerical values, so m is the variable.',
        'Look for the letter that stands in place of a changing number.',
      ),
      q(
        'Write “three more than twice a number n” as an algebraic expression.',
        '2n + 3',
        [
          d('3n + 2', 'This writes two more than three times n, swapping the multiplier (2) and the added constant (3).'),
          d('2(n + 3)', 'Brackets double the sum n + 3 to give 2n + 6, rather than adding 3 after doubling n.'),
          d('n² + 3', '“Twice” means multiply by 2 (2n), whereas n² means the number squared.'),
        ],
        'Twice n is 2n, and three more than that is 2n + 3.',
        'Write “twice n” first, then add 3 to it.',
      ),
      q(
        'What is the coefficient of p in p − 6?',
        '1',
        [
          d('0', 'If the coefficient were 0, then 0p = 0 and the p-term would disappear completely. A bare variable has coefficient 1.'),
          d('−6', '−6 is the constant term without a variable; look for the numerical factor multiplying p.'),
          d('p', 'p is the variable itself, whereas a coefficient is the number multiplying the variable.'),
        ],
        'Because 1 × p = p, the unwritten coefficient in front of p is 1.',
        'Ask what number multiplies p without changing its value.',
        true,
      ),
      q(
        'Why is 4x different from x⁴?',
        '4x means 4 × x, while x⁴ means x multiplied by itself four times',
        [
          d('4x means x + 4, while x⁴ means 4 × x', '4x is multiplication (4 × x), not addition, and x⁴ is repeated multiplication of x four times.'),
          d('4x and x⁴ are always equal for every value of x', 'Test x = 2: 4(2) = 8 while 2⁴ = 16, proving the two expressions are not equal.'),
          d('4x is only used for positive numbers while x⁴ is only for negative numbers', 'Both expressions work for any real value of x; they differ in whether 4 is a coefficient or an exponent.'),
        ],
        '4x = x + x + x + x = 4 × x, whereas x⁴ = x · x · x · x. At x = 2, 4x = 8 while x⁴ = 16.',
        'Compare a coefficient in front of x with an exponent written above x.',
        true,
      ),
    ],
  ),

  lesson(
    'G8-ALG-SIMPLIFY-LIKE-TERMS',
    'Grade 8',
    'G8-LIKE-TERMS',
    'Grade 8 bridge: simplifying like terms',
    'By the end of this bridge, you should be able to add and subtract like terms accurately before working with Grade 9 polynomials.',
    'Like terms share the same variable letter (or are both constants). Combine like terms by adding or subtracting their coefficients while keeping the letter unchanged. Leave unlike terms separate.',
    'Simplify 5a + 4b − 2a + b.\n1. Combine a-terms: 5a − 2a = 3a.\n2. Combine b-terms: 4b + 1b = 5b.\n3. Result: 3a + 5b.',
    'Never merge a variable term with a constant term: 4x + 7 cannot be written as 11x.',
    [
      q(
        'Simplify 6k + 3k − 2k.',
        '7k',
        [
          d('11k', 'Adding 6 + 3 + 2 ignores the subtraction sign in front of 2k. Subtract 2 from 9.'),
          d('7k³', 'Adding like terms never changes the exponent on k. Keep the variable simply as k.'),
          d('7', 'Dropping the variable k loses what is being counted. Keep k attached to the combined coefficient.'),
        ],
        'Combine the coefficients of k: (6 + 3 − 2)k = 7k.',
        'Add 6 and 3, then subtract 2, keeping k unchanged.',
      ),
      q(
        'Simplify 5a + 4b − 2a + b.',
        '3a + 5b',
        [
          d('3a + 4b', 'Skipping +b forgets that b means 1b. Add 4b + 1b = 5b.'),
          d('7a + 5b', 'Adding 5a + 2a ignores the minus sign directly in front of 2a. Compute 5a − 2a.'),
          d('8ab', 'a-terms and b-terms are unlike and cannot be combined into a single ab term.'),
        ],
        '(5a − 2a) + (4b + 1b) = 3a + 5b.',
        'Group the a-terms together and the b-terms together, remembering b = 1b.',
      ),
      q(
        'Simplify 8x − 3 − 5x + 9.',
        '3x + 6',
        [
          d('3x − 12', 'Combining −3 + 9 as −12 adds 3 and 9 with a negative sign. Start at −3 and move 9 right to +6.'),
          d('13x + 6', 'Adding 8x + 5x ignores the subtraction sign in front of 5x. Combine 8x − 5x = 3x.'),
          d('9x', 'Merging 3x and +6 into 9x combines a variable term with a constant term.'),
        ],
        '(8x − 5x) + (−3 + 9) = 3x + 6.',
        'Combine 8x − 5x first, then combine −3 + 9.',
        true,
      ),
      q(
        'Why does 4x + 7 stay 4x + 7?',
        '4x has the variable x and 7 is a constant, so they are unlike terms',
        [
          d('Because 4 and 7 have no common factor', 'Even with a common factor (such as 4x + 8), unlike terms still cannot add into one single term.'),
          d('Because 4x + 7 actually simplifies to 11x', 'Test x = 1: 4(1) + 7 = 11, but at x = 2, 4(2) + 7 = 15 while 11(2) = 22, so they are not equal.'),
          d('Because addition expressions can never be simplified', 'Addition simplifies whenever terms are like—for example 4x + 7x = 11x.'),
        ],
        'Only terms with the same variable part can be added. Because 7 has no x factor, 4x + 7 is already in simplest form.',
        'Check whether 4x and 7 have the same variable part.',
        true,
      ),
    ],
  ),

  lesson(
    'G8-EQ-LINEAR-INVERSES',
    'Grade 8',
    'G8-LIN-INV',
    'Grade 8 bridge: solving simple linear equations',
    'By the end of this bridge, you should be able to solve one-step and two-step linear equations using additive and multiplicative inverses.',
    'To isolate the unknown, undo addition/subtraction first using the opposite operation, then undo multiplication/division—always doing the exact same step on both sides to keep the equation balanced.',
    'Solve 2x − 5 = 13.\n1. Add 5 to both sides: 2x = 18.\n2. Divide both sides by 2: x = 9.\n3. Check: 2(9) − 5 = 13.',
    'Do not apply the same operation instead of its inverse: to undo +9, subtract 9 rather than adding 9.',
    [
      q(
        'Solve x + 9 = 14.',
        'x = 5',
        [
          d('x = 23', 'Adding 9 to 14 instead of subtracting 9 does not undo +9. Use the opposite operation on both sides.'),
          d('x = −5', 'Computing 9 − 14 reverses the subtraction order. Subtract 9 from 14.'),
          d('x = 14/9', 'Dividing by 9 undoes multiplication, not addition. Here 9 is added to x.'),
        ],
        'Subtract 9 from both sides: x = 14 − 9 = 5.',
        'Undo adding 9 by performing its inverse operation on both sides.',
      ),
      q(
        'Solve 4x = 28.',
        'x = 7',
        [
          d('x = 24', 'Subtracting 4 from 28 treats 4x as x + 4. Because 4 multiplies x, divide both sides by 4.'),
          d('x = 112', 'Multiplying 28 by 4 applies multiplication again instead of its inverse division.'),
          d('x = 32', 'Adding 4 to 28 uses an additive step instead of dividing by the coefficient 4.'),
        ],
        'Divide both sides by 4: x = 28 ÷ 4 = 7.',
        'Undo multiplying by 4 using division.',
      ),
      q(
        'Solve 2x − 5 = 13.',
        'x = 9',
        [
          d('x = 4', 'Subtracting 5 from 13 gives 8 instead of adding 5 to undo −5. Add 5 to both sides first.'),
          d('x = 18', 'Adding 5 to both sides gives 2x = 18; don’t forget to divide both sides by 2.'),
          d('x = 16', 'Subtracting 2 from 18 instead of dividing by 2 uses the wrong inverse for 2x.'),
        ],
        'Add 5 to both sides: 2x = 18. Divide both sides by 2: x = 9. Check: 2(9) − 5 = 13.',
        'Undo subtracting 5 first, then divide by 2.',
        true,
      ),
      q(
        'Why do we add 5 to both sides when solving x − 5 = 12?',
        'Adding 5 is the inverse of subtracting 5 and keeps both sides equal',
        [
          d('Because adding 5 to the right side alone makes x smaller', 'Changing only one side breaks the equality; both sides must change identically.'),
          d('Because every equation must end with an addition step', 'Equations use whichever inverse undoes the given operation—for x + 5 = 12 we subtract 5.'),
          d('Because 5 and 12 must always be added before checking the sign', 'We add 5 specifically because −5 appears on the variable’s side, not as a blanket rule.'),
        ],
        '−5 + 5 = 0 isolates x on the left, and adding 5 to the right keeps the balance: x = 17.',
        'Think about both undoing −5 and keeping the equation balanced.',
        true,
      ),
    ],
  ),

  lesson(
    'G8-FUNC-INPUT-OUTPUT',
    'Grade 8',
    'G8-FUNC-IO',
    'Grade 8 bridge: flow diagrams and input-output rules',
    'By the end of this bridge, you should be able to find outputs and reverse simple flow diagrams to find inputs.',
    'A flow diagram applies operations to an input in order from left to right to produce an output. To work backwards from an output to an input, use the inverse operations in the reverse order. This bridge prepares you for Grade 9 functions and tables.',
    'Flow diagram: input → [× 3] → [+ 1] → output.\nFor input 4: 4 × 3 = 12, then 12 + 1 = 13.\nTo reverse output 13: 13 − 1 = 12, then 12 ÷ 3 = 4.',
    'When reversing a two-step flow diagram, undo the LAST operation first, not the first operation.',
    [
      q(
        'A flow diagram applies the rule “multiply by 3, then add 1”. What is the output for input 4?',
        '13',
        [
          d('15', 'Adding 1 to 4 first and then multiplying by 3 reverses the order of the flow diagram.'),
          d('8', 'Adding 4 + 3 + 1 treats “multiply by 3” as addition. Multiply 4 by 3 first.'),
          d('11', 'Subtracting 1 instead of adding 1 gives 12 − 1 = 11. Follow the +1 step.'),
        ],
        'Step 1: 4 × 3 = 12. Step 2: 12 + 1 = 13.',
        'Multiply the input by 3 first, then add 1.',
      ),
      q(
        'Using the rule y = x − 6, what output matches input x = 2?',
        '−4',
        [
          d('4', 'Computing 6 − 2 reverses the subtraction order. Start at 2 and subtract 6.'),
          d('8', 'Adding 2 + 6 ignores the minus sign in x − 6. Move 6 units left from 2.'),
          d('−8', 'Treating 2 as negative gives −2 − 6 = −8. Here the input is +2.'),
        ],
        'Substitute x = 2: y = 2 − 6 = −4.',
        'Start at 2 on the number line and move 6 steps to the left.',
      ),
      q(
        'In a flow diagram with rule “multiply by 5”, which input gives output 35?',
        '7',
        [
          d('175', 'Multiplying 35 × 5 applies the forward rule instead of reversing it. Divide 35 by 5 to find the input.'),
          d('30', 'Subtracting 5 from 35 uses the inverse of addition rather than the inverse of multiplication.'),
          d('40', 'Adding 5 to 35 moves further away from the input. Undo × 5 by dividing by 5.'),
        ],
        'To reverse “multiply by 5”, divide the output by 5: 35 ÷ 5 = 7.',
        'Use the inverse of multiplying by 5 on the output 35.',
        true,
      ),
      q(
        'How do you reverse a two-step flow diagram to find an input from an output?',
        'Apply the inverse operations in the reverse order',
        [
          d('Apply the same operations in the same order a second time', 'Repeating the forward rule scales the output further instead of returning to the input.'),
          d('Apply the inverse operations in the original left-to-right order', 'Undoing the first step before the second step fails—test it on “× 3 then + 1” with output 13.'),
          d('Subtract the output from the input rule number', 'Only the specific inverse of each operation in reverse order recovers the original input.'),
        ],
        'Because the last operation acted most recently, undo it first, then undo the earlier operation.',
        'Think about putting on socks then shoes: which one comes off first?',
        true,
      ),
    ],
  ),

  lesson(
    'G8-GRAPH-PLOT-ORDERED-PAIRS',
    'Grade 8',
    'G8-ORDERED-PAIRS',
    'Grade 8 bridge: ordered pairs on the Cartesian plane',
    'By the end of this bridge, you should be able to read and locate ordered pairs (x, y) accurately on the Cartesian plane.',
    'Every point on the Cartesian plane is written as an ordered pair (x, y). Starting from the origin (0, 0), move horizontally by x (right if positive, left if negative), then vertically by y (up if positive, down if negative). Points with x = 0 lie on the y-axis; points with y = 0 lie on the x-axis.',
    'Locate (−4, 6).\n1. Start at origin (0, 0).\n2. Move 4 units left because x = −4.\n3. Move 6 units up because y = 6.\n4. This places the point in Quadrant II.',
    'Always move along the horizontal x-axis first and the vertical y-axis second: (2, 5) and (5, 2) are different locations.',
    [
      q(
        'In the ordered pair (3, −2), which number is the x-coordinate?',
        '3',
        [
          d('−2', '−2 is the second number, which gives the vertical y-coordinate. The x-coordinate is always written first.'),
          d('1', 'Adding 3 + (−2) combines the two coordinates instead of reading the first entry.'),
          d('−6', 'Multiplying the coordinates does not give the x-coordinate; read the first number directly.'),
        ],
        'An ordered pair is always written (x, y), so the x-coordinate is 3.',
        'Read the first coordinate in (x, y).',
      ),
      q(
        'Where is the point (0, 5) located on the Cartesian plane?',
        'On the positive y-axis, 5 units above the origin',
        [
          d('On the positive x-axis, 5 units right of the origin', 'That is the point (5, 0). Here x = 0 means no horizontal shift, and y = 5 moves up the y-axis.'),
          d('At the origin (0, 0)', 'Only (0, 0) is at the origin; here the y-coordinate is 5 units upward.'),
          d('In Quadrant I, 5 units right and 5 units up', '5 units right and 5 units up is (5, 5), whereas (0, 5) has x = 0.'),
        ],
        'With x = 0 and y = 5, move 0 horizontally and 5 vertically upward, landing on the positive y-axis.',
        'Check which coordinate is 0 and which direction the non-zero coordinate moves.',
      ),
      q(
        'Which quadrant contains the point (−4, 6)?',
        'Quadrant II (left of the y-axis and above the x-axis)',
        [
          d('Quadrant I (right of the y-axis and above the x-axis)', 'Quadrant I has both x > 0 and y > 0, whereas here x = −4 is negative.'),
          d('Quadrant III (left of the y-axis and below the x-axis)', 'Quadrant III has both coordinates negative, whereas y = 6 is positive.'),
          d('Quadrant IV (right of the y-axis and below the x-axis)', 'Quadrant IV has x > 0 and y < 0, which reverses both signs of (−4, 6).'),
        ],
        'x = −4 moves left of the y-axis and y = 6 moves above the x-axis, placing (−4, 6) in Quadrant II.',
        'Check the sign of x (left/right) and the sign of y (up/down) separately.',
        true,
      ),
      q(
        'Why are (2, 5) and (5, 2) different points on a Cartesian plane?',
        'The first number always gives horizontal movement (x) and the second gives vertical movement (y)',
        [
          d('Because the numbers 2 and 5 are prime numbers', 'Order matters for every unequal pair of coordinates, whether prime or composite.'),
          d('Because (2, 5) is in Quadrant I while (5, 2) is in Quadrant II', 'Both points have positive coordinates and sit in Quadrant I, just at different positions.'),
          d('They are actually the same point because 2 + 5 = 5 + 2', 'Coordinates are ordered positions, not sums: (2, 5) is 2 right and 5 up, while (5, 2) is 5 right and 2 up.'),
        ],
        'The word “ordered” means sequence matters: (2, 5) has x = 2, y = 5, while (5, 2) has x = 5, y = 2.',
        'Trace the horizontal and vertical steps from the origin for each pair.',
        true,
      ),
    ],
  ),
];

function hash(value) {
  return [...value].reduce((total, character) => ((total * 31) + character.charCodeAt(0)) >>> 0, 29);
}

const explicitFeedbackByQuestion = {};
for (const item of lessons) {
  item.questions.forEach((question, index) => {
    const feedbackKey = `${item.slug}.${String(index + 1).padStart(2, '0')}`;
    explicitFeedbackByQuestion[feedbackKey] = Object.freeze(
      Object.fromEntries(question.wrong.map((entry) => [entry.label, entry.feedback])),
    );
  });
}
Object.freeze(explicitFeedbackByQuestion);

function buildPracticeQuestions() {
  const keys = ['A', 'B', 'C', 'D'];
  return lessons.flatMap((item) => item.questions.map((question, index) => {
    const prefix = item.grade === 'Grade 8' ? 'G8' : 'G9';
    const sequence = String(index + 1).padStart(2, '0');
    const code = `Q.${prefix}.T2.PRACTICE.${item.slug}.${sequence}`;
    const feedbackKey = `${item.slug}.${sequence}`;
    const explicitMap = explicitFeedbackByQuestion[feedbackKey];
    const entries = [
      { label: question.correct, correct: true, feedback: null },
      ...question.wrong.map((entry) => ({ label: entry.label, correct: false, feedback: explicitMap[entry.label] })),
    ];
    const shift = hash(code) % 4;
    const rotated = entries.map((_, position) => entries[(position + shift) % 4]);
    const options = {};
    const distractorExplanations = {};
    let correctOption = '';
    rotated.forEach((entry, position) => {
      const key = keys[position];
      options[key] = entry.label;
      if (entry.correct) correctOption = key;
      else distractorExplanations[key] = entry.feedback;
    });
    return {
      code,
      skillCode: item.skillCode,
      grade: item.grade,
      activityCode: `A.${prefix}.T2.${item.slug}`,
      prompt: question.prompt,
      correct: question.correct,
      options,
      correctOption,
      distractorExplanations,
      feedbackSource: 'explicitly_authored_v3',
      feedbackByWrong: { ...explicitMap },
      solution: question.solution,
      hint: question.hint,
      reasoning: question.reasoning,
      reviewRecord: question.reviewRecord,
    };
  }));
}

module.exports = { lessons, buildPracticeQuestions, explicitFeedbackByQuestion };
