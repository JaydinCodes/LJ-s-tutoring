-- Generated from scripts/grade9-term2-learning-content.cjs. Do not hand-edit.
-- Grade 9 Term 2 instructional content remains draft and review-gated in every production database.

with authored(skill_code,title,learning_objective,explanation,worked_example,common_misconception) as (
values
  ('G9.ALG.LANGUAGE', 'Algebraic language and polynomial structure', 'By the end of this lesson, you should be able to identify terms, coefficients, constants, variables and polynomial types accurately.', 'An algebraic expression is made of terms separated by + or − signs outside brackets. Every term keeps the sign immediately in front of it. The numerical factor multiplying a variable is its coefficient, a term without a variable is a constant, and expressions with 1, 2 or 3 unlike terms are monomials, binomials or trinomials.', 'Analyse 5x² − 4x − 9.
1. Terms: 5x², −4x and −9 (three terms, so it is a trinomial).
2. Coefficient of x² is 5; coefficient of x is −4.
3. Constant term is −9.', 'Do not drop the negative sign in front of a term: in 5x² − 4x − 9, the coefficient of x is −4, not 4.'),
  ('G9.ALG.LIKE_TERMS', 'Identifying and combining like terms', 'By the end of this lesson, you should be able to identify like terms and simplify algebraic expressions by combining them.', 'Like terms have the exact same variable factors raised to the exact same exponents, although their order of multiplication can differ (for example xy and yx). Combine like terms by adding or subtracting their coefficients while keeping the variable part unchanged.', 'Simplify 4a² − 6a + a² + 2a.
1. Group a² terms: 4a² + 1a² = 5a².
2. Group a terms: −6a + 2a = −4a.
3. Final simplified form: 5a² − 4a.', 'Combining like terms never changes the exponents: 4a² + a² is 5a², not 5a⁴.'),
  ('G9.ALG.SUBSTITUTION', 'Substituting values into algebraic expressions', 'By the end of this lesson, you should be able to substitute positive and negative integers into expressions using brackets and order of operations.', 'Substitution replaces each variable with its given numerical value. Always place negative values inside brackets before applying exponents or multiplication, then follow BODMAS: brackets, powers, multiplication/division, addition/subtraction.', 'Evaluate 2a² − 5a when a = −3.
1. Substitute with brackets: 2(−3)² − 5(−3).
2. Power first: (−3)² = 9.
3. Multiply: 2(9) = 18 and −5(−3) = +15.
4. Add: 18 + 15 = 33.', 'Do not multiply 2 × (−3) before squaring in 2a²: exponents come before multiplication.'),
  ('G9.ALG.DISTRIBUTIVE', 'Applying the distributive property', 'By the end of this lesson, you should be able to expand single-bracket expressions with positive and negative factors and simplify like terms.', 'The distributive law states that a(b + c) = ab + ac. Multiply the factor outside the bracket—including its sign—by every single term inside the bracket, then collect any like terms.', 'Expand and simplify 5(x + 2) − 2(x − 4).
1. First bracket: 5(x) + 5(2) = 5x + 10.
2. Second bracket: −2(x) + (−2)(−4) = −2x + 8.
3. Combine like terms: 3x + 18.', 'A negative factor outside a bracket flips the sign of every term inside: −2(x − 4) = −2x + 8, not −2x − 8.'),
  ('G9.ALG.EXPAND.MONOMIAL', 'Multiplying a monomial by a polynomial', 'By the end of this lesson, you should be able to expand a monomial times a polynomial using exponent laws and simplify like terms.', 'When multiplying a monomial by each term of a polynomial, multiply the signed coefficients and add the exponents of matching bases (xᵐ × xⁿ = xᵐ⁺ⁿ). Then collect any like terms.', 'Expand −3a²(2a − 5b).
1. First term: (−3a²)(2a¹) = −6a³.
2. Second term: (−3a²)(−5b) = +15a²b.
3. Combined: −6a³ + 15a²b.', 'Do not multiply exponents when multiplying terms with the same base: a² × a¹ = a³, not a².'),
  ('G9.ALG.EXPAND.BINOMIAL', 'Expanding the product of two binomials', 'By the end of this lesson, you should be able to multiply two binomials systematically and simplify the resulting trinomial or binomial.', 'Multiply every term in the first binomial by every term in the second binomial—four products in total (First, Outer, Inner, Last)—then combine the middle like terms. When the two binomials are conjugates (x − a)(x + a), the middle terms cancel to leave x² − a².', 'Expand (2x − 1)(x + 4).
1. First: 2x(x) = 2x².
2. Outer: 2x(4) = +8x.
3. Inner: (−1)(x) = −x.
4. Last: (−1)(4) = −4.
5. Combine: 2x² + 7x − 4.', 'Do not multiply only First and Last terms: omitting the Outer and Inner cross terms loses the middle term.'),
  ('G9.ALG.EXPAND.BINOMIAL_SQUARE', 'Squaring a binomial', 'By the end of this lesson, you should be able to expand the square of a binomial accurately without omitting the middle term.', 'Squaring a binomial means multiplying it by itself: (a + b)² = (a + b)(a + b) = a² + 2ab + b², and (a − b)² = a² − 2ab + b². Always include twice the product of the two terms in the middle.', 'Expand (2a − 3)².
1. Rewrite as (2a − 3)(2a − 3).
2. Square first term: (2a)² = 4a².
3. Double the product: 2(2a)(−3) = −12a.
4. Square last term: (−3)² = +9.
5. Result: 4a² − 12a + 9.', 'Never distribute an exponent across addition or subtraction: (a + b)² is a² + 2ab + b², never a² + b².'),
  ('G9.ALG.FACTOR.COMMON', 'Factorising by highest common factor', 'By the end of this lesson, you should be able to factorise expressions completely by taking out the highest common numerical, variable or bracket factor.', 'Factorisation reverses the distributive law. Find the highest common factor (HCF) of all coefficients and the lowest shared power of each common variable, write it outside a bracket, and divide every original term by that HCF. Check your answer by expanding.', 'Factorise 6x²y − 9xy².
1. HCF of 6 and 9 is 3.
2. Lowest shared powers: x¹ and y¹ → HCF = 3xy.
3. Divide each term by 3xy: 6x²y ÷ 3xy = 2x and −9xy² ÷ 3xy = −3y.
4. Result: 3xy(2x − 3y).', 'When a term equals the HCF itself, dividing leaves 1 inside the bracket—never 0 or an empty space.'),
  ('G9.ALG.FACTOR.DOTS', 'Factorising a difference of two squares', 'By the end of this lesson, you should be able to recognise and factorise a difference of two squares, including after removing a common factor.', 'A difference of two squares has two perfect-square terms separated by subtraction: a² − b² = (a − b)(a + b). Always check for a highest common factor first—sometimes a hidden difference of squares appears only after pulling out an HCF.', 'Factorise 2x² − 50.
1. Take out the HCF 2 first: 2(x² − 25).
2. Recognise x² − 5² inside the bracket.
3. Apply DOTS: 2(x − 5)(x + 5).', 'Do not write a² − b² as (a − b)², and remember that a sum of two squares like a² + b² does not factorise with this rule.'),
  ('G9.ALG.FACTOR.TRINOMIAL', 'Factorising quadratic trinomials', 'By the end of this lesson, you should be able to factorise monic quadratic trinomials x² + bx + c (and remove a common factor first when present).', 'To factorise x² + bx + c into (x + p)(x + q), find two integers p and q whose product is c and whose sum is b. Use the sign of c first: a positive c means p and q share the same sign as b; a negative c means they have opposite signs with the larger magnitude matching b. Always check for an HCF first.', 'Factorise x² − 5x − 14.
1. Product c = −14 (opposite signs), sum b = −5.
2. Factor pairs of 14: 1 & 14, 2 & 7.
3. −7 + 2 = −5 and (−7)(2) = −14.
4. Result: (x − 7)(x + 2).', 'Do not guess signs without expanding back: swapping the signs flips the sign of the middle term.'),
  ('G9.ALG.FRACTIONS.SIMPLIFY', 'Simplifying algebraic fractions by factorisation', 'By the end of this lesson, you should be able to simplify algebraic fractions by factorising numerator and denominator before cancelling common factors.', 'You may only cancel factors that multiply the entire numerator and the entire denominator. Never cancel terms separated by + or − signs. Factorise both top and bottom first (using HCF, DOTS or trinomials), note any restriction where the denominator would be zero, then cancel identical factors.', 'Simplify (x² − 9) / (x + 3) where x ≠ −3.
1. Factorise numerator via DOTS: (x − 3)(x + 3).
2. Write fraction: (x − 3)(x + 3) / (x + 3).
3. Cancel common factor (x + 3).
4. Result: x − 3.', 'Never cancel across addition or subtraction: (x + 6)/x does NOT simplify to 6.'),
  ('G9.EQN.MULTI_STEP', 'Solving linear equations', 'By the end of this lesson, you should be able to solve linear equations with variables on one or both sides and verify solutions by substitution.', 'An equation states that two expressions are equal. Keep both sides balanced by applying the exact same inverse operation to both sides until the variable stands alone. When the variable appears on both sides, collect variable terms on one side and constants on the other, then check your answer in the original equation.', 'Solve 7x − 4 = 3x + 12.
1. Subtract 3x from both sides: 4x − 4 = 12.
2. Add 4 to both sides: 4x = 16.
3. Divide both sides by 4: x = 4.
4. Check: 7(4) − 4 = 24 and 3(4) + 12 = 24.', 'Never change a term on one side without performing the exact same operation on the other side.'),
  ('G9.EQN.BRACKETS', 'Solving linear equations with brackets', 'By the end of this lesson, you should be able to expand brackets accurately and solve the resulting linear equation.', 'Expand brackets using the distributive law (paying special attention to negative signs in front of brackets), simplify like terms on each side, and then solve the linear equation using inverse operations. Always check your value in the original bracketed equation.', 'Solve 4(x − 1) = 2(x + 5).
1. Expand both sides: 4x − 4 = 2x + 10.
2. Subtract 2x: 2x − 4 = 10.
3. Add 4: 2x = 14.
4. Divide by 2: x = 7.
5. Check: 4(6) = 24 and 2(12) = 24.', 'In 5 − 2(x − 3) = 1, do not subtract 5 − 2 first: multiply −2 into the bracket before combining with 5.'),
  ('G9.EQN.FRACTIONS', 'Solving linear equations with fractions', 'By the end of this lesson, you should be able to clear numerical denominators using the lowest common denominator (LCD) and solve fractional linear equations.', 'To remove fractions from an equation, find the lowest common denominator (LCD) of all fractions and multiply EVERY term on BOTH sides—including whole-number terms—by the LCD. Then solve the resulting integer equation and verify by substituting back.', 'Solve x/2 + x/3 = 10.
1. LCD of 2 and 3 is 6.
2. Multiply every term by 6: 6(x/2) + 6(x/3) = 6(10).
3. Simplify: 3x + 2x = 60 → 5x = 60.
4. Divide by 5: x = 12.
5. Check: 12/2 + 12/3 = 6 + 4 = 10.', 'Never multiply only the fraction terms by the LCD: integer terms on both sides must also be multiplied by the LCD.'),
  ('G9.EQN.ZERO_PRODUCT', 'Using the zero-product principle', 'By the end of this lesson, you should be able to solve equations written as a product of factors equal to zero.', 'The zero-product principle says that if A × B = 0, then A = 0 or B = 0 (or both). Set each variable factor equal to zero and solve the resulting linear equations separately. This principle ONLY works when the other side of the equation is 0.', 'Solve (2x − 6)(x + 5) = 0.
1. Set first factor to 0: 2x − 6 = 0 → 2x = 6 → x = 3.
2. Set second factor to 0: x + 5 = 0 → x = −5.
3. Solutions: x = 3 or x = −5.', 'Do not read off the numbers inside the brackets with the same sign: (x + 5) = 0 gives x = −5, not +5.'),
  ('G9.EQN.FACTORISED', 'Solving equations by factorisation', 'By the end of this lesson, you should be able to rearrange a quadratic equation to equal zero, factorise it, and find all solutions.', 'To solve a quadratic equation by factorisation: (1) move all terms to one side so the other side is 0, (2) factorise completely using HCF, DOTS or trinomial factorisation, and (3) apply the zero-product principle. Never divide both sides by the variable x, as doing so deletes the solution x = 0.', 'Solve x² + 6x + 8 = 0.
1. Right-hand side is already 0.
2. Factorise: (x + 2)(x + 4) = 0.
3. Zero-product principle: x + 2 = 0 or x + 4 = 0.
4. Solutions: x = −2 or x = −4.', 'Do not divide an equation like x² = 7x by x—rearrange to x² − 7x = 0 and factorise so x = 0 is not lost.'),
  ('G9.EQN.EXPONENTIAL', 'Solving simple exponential equations', 'By the end of this lesson, you should be able to solve simple exponential equations by expressing both sides with the same base and equating exponents.', 'In an exponential equation, the unknown appears in the exponent (such as 2ˣ = 32). Express both sides as powers of the same positive base (other than 1). Once aᵐ = aⁿ, their exponents must be equal: m = n. Remember also that a⁰ = 1 for any non-zero base a.', 'Solve 3^(x + 1) = 27.
1. Rewrite 27 with base 3: 27 = 3³.
2. Equation becomes 3^(x + 1) = 3³.
3. Equate exponents: x + 1 = 3.
4. Solve: x = 2.', 'Never divide by the base in an exponential equation: 2ˣ = 16 means 2ˣ = 2⁴ (so x = 4), NOT x = 16 ÷ 2.'),
  ('G9.FUNC.INPUT_OUTPUT', 'Determining inputs and outputs of a function', 'By the end of this lesson, you should be able to calculate output values from inputs and solve for input values from given outputs using flow diagrams, tables and formulae.', 'A function rule maps each input value (usually x) to a single output value (usually y). To find an output, substitute the input into the rule. To find a missing input from a known output, substitute for y and solve the equation—or reverse the flow diagram operations in reverse order.', 'Given y = 3x + 2, find the input when y = 20.
1. Substitute y = 20: 20 = 3x + 2.
2. Subtract 2: 18 = 3x.
3. Divide by 3: x = 6.
4. Check: 3(6) + 2 = 20.', 'Do not substitute a given output value into x: always check whether the given number is the input or the output.'),
  ('G9.FUNC.RULE_FROM_TABLE', 'Determining a functional rule from a table', 'By the end of this lesson, you should be able to derive and verify an algebraic rule from an input-output table or flow diagram.', 'When inputs increase by 1 and outputs change by a constant step m, the rule is linear: y = mx + c. Find m from the constant change in y per +1 change in x, then substitute one pair (x, y) to find c. Always verify your formula against at least two other pairs in the table, and check for non-linear rules like y = x² when differences are not constant.', 'Table: (1, 5), (2, 8), (3, 11), (4, 14).
1. Constant step in y per +1 in x is +3, so y = 3x + c.
2. At x = 1, y = 5: 3(1) + c = 5 → c = 2.
3. Rule: y = 3x + 2.
4. Check at x = 4: 3(4) + 2 = 14.', 'Never trust a rule tested on only one row of a table: infinitely many rules pass through a single pair.'),
  ('G9.FUNC.EQUIVALENT_FORMS', 'Equivalent representations of a relationship', 'By the end of this lesson, you should be able to translate between verbal rules, flow diagrams, tables, formulae and graphs and justify when two representations are equivalent.', 'The same mathematical relationship can be shown in words, a flow diagram, an input-output table, an algebraic formula or a graph on the Cartesian plane. Two representations are equivalent if and only if they produce the exact same output y for every input x.', 'Check whether the verbal rule “double the input and add 3”, the formula y = 2x + 3, and points (0, 3) and (2, 7) are equivalent.
1. Verbal → formula: 2x + 3.
2. At x = 0: y = 3 → (0, 3).
3. At x = 2: y = 7 → (2, 7).
4. At x = 4: y = 11 → (4, 11). All match.', 'Do not judge equivalence from one shared number in two formulas or graphs: verify at least two ordered pairs across forms.'),
  ('G8-ALG-LANGUAGE-TERMS', 'Grade 8 bridge: algebraic language and terms', 'By the end of this bridge, you should be able to identify variables, coefficients and constants and translate simple phrases into algebraic expressions.', 'In algebra, a letter such as m or x stands for a variable number. Writing 2n means 2 × n (with coefficient 2), and writing p alone means 1p (coefficient 1). This foundation supports Grade 9 algebraic language and polynomials.', 'Translate “three more than twice a number n”.
1. Twice a number n is 2n.
2. Three more means add 3.
3. Expression: 2n + 3.', 'Do not confuse 4x (meaning 4 × x) with x⁴ (meaning x × x × x × x).'),
  ('G8-ALG-SIMPLIFY-LIKE-TERMS', 'Grade 8 bridge: simplifying like terms', 'By the end of this bridge, you should be able to add and subtract like terms accurately before working with Grade 9 polynomials.', 'Like terms share the same variable letter (or are both constants). Combine like terms by adding or subtracting their coefficients while keeping the letter unchanged. Leave unlike terms separate.', 'Simplify 5a + 4b − 2a + b.
1. Combine a-terms: 5a − 2a = 3a.
2. Combine b-terms: 4b + 1b = 5b.
3. Result: 3a + 5b.', 'Never merge a variable term with a constant term: 4x + 7 cannot be written as 11x.'),
  ('G8-EQ-LINEAR-INVERSES', 'Grade 8 bridge: solving simple linear equations', 'By the end of this bridge, you should be able to solve one-step and two-step linear equations using additive and multiplicative inverses.', 'To isolate the unknown, undo addition/subtraction first using the opposite operation, then undo multiplication/division—always doing the exact same step on both sides to keep the equation balanced.', 'Solve 2x − 5 = 13.
1. Add 5 to both sides: 2x = 18.
2. Divide both sides by 2: x = 9.
3. Check: 2(9) − 5 = 13.', 'Do not apply the same operation instead of its inverse: to undo +9, subtract 9 rather than adding 9.'),
  ('G8-FUNC-INPUT-OUTPUT', 'Grade 8 bridge: flow diagrams and input-output rules', 'By the end of this bridge, you should be able to find outputs and reverse simple flow diagrams to find inputs.', 'A flow diagram applies operations to an input in order from left to right to produce an output. To work backwards from an output to an input, use the inverse operations in the reverse order. This bridge prepares you for Grade 9 functions and tables.', 'Flow diagram: input → [× 3] → [+ 1] → output.
For input 4: 4 × 3 = 12, then 12 + 1 = 13.
To reverse output 13: 13 − 1 = 12, then 12 ÷ 3 = 4.', 'When reversing a two-step flow diagram, undo the LAST operation first, not the first operation.'),
  ('G8-GRAPH-PLOT-ORDERED-PAIRS', 'Grade 8 bridge: ordered pairs on the Cartesian plane', 'By the end of this bridge, you should be able to read and locate ordered pairs (x, y) accurately on the Cartesian plane.', 'Every point on the Cartesian plane is written as an ordered pair (x, y). Starting from the origin (0, 0), move horizontally by x (right if positive, left if negative), then vertically by y (up if positive, down if negative). Points with x = 0 lie on the y-axis; points with y = 0 lie on the x-axis.', 'Locate (−4, 6).
1. Start at origin (0, 0).
2. Move 4 units left because x = −4.
3. Move 6 units up because y = 6.
4. This places the point in Quadrant II.', 'Always move along the horizontal x-axis first and the vertical y-axis second: (2, 5) and (5, 2) are different locations.')
)
insert into public.learning_skill_content(curriculum_skill_id,title,learning_objective,explanation,worked_example,common_misconception,source_tier,review_status,review_notes)
select skill.id, authored.title, authored.learning_objective, authored.explanation, authored.worked_example, authored.common_misconception, 'Odysseus_authored', 'draft', 'Grade 9 Term 2 Sprint 2 authored lesson. Verify mathematics, language, worked example and misconception before approval.'
from authored join public.curriculum_skills skill on skill.skill_code=authored.skill_code
on conflict(curriculum_skill_id) do update set
  title=excluded.title,
  learning_objective=excluded.learning_objective,
  explanation=excluded.explanation,
  worked_example=excluded.worked_example,
  common_misconception=excluded.common_misconception,
  updated_at=now()
where public.learning_skill_content.review_status in ('draft','rejected');

with authored(item_code,skill_code,grade,prompt,answer_config,solution,reasoning_classification,cognitive_level) as (
values
  ('Q.G9.T2.PRACTICE.ALG-LANG.01', 'G9.ALG.LANGUAGE', 'Grade 9', 'In the expression 5x³ − 4x + 9, what is the coefficient of x?', '{"type":"multiple_choice","options":{"A":"9","B":"−4","C":"4","D":"5"},"correct_option":"B","distractor_explanations":{"A":"9 has no variable attached, so it is the constant term rather than the coefficient of x. Look at the x term instead.","C":"Dropping the minus sign misses that each term owns the sign directly before it. Read −4x together to find the coefficient of x.","D":"5 is the coefficient of x³, not of x. Check the exponent on each term before reading its numerical factor."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'The terms are 5x³, −4x and +9. The numerical factor multiplying x is −4.', 'procedural', 'routine'),
  ('Q.G9.T2.PRACTICE.ALG-LANG.02', 'G9.ALG.LANGUAGE', 'Grade 9', 'How many terms are in 3a² − 7ab + 2b − 5?', '{"type":"multiple_choice","options":{"A":"4 terms","B":"3 terms","C":"5 terms","D":"2 terms"},"correct_option":"A","distractor_explanations":{"B":"Counting only the terms with variables omits the constant −5. Every constant separated by + or − is also a term.","C":"Counting individual letters or factors inside 7ab splits one product term apart. Multiplication keeps −7ab as a single term.","D":"Only + and − signs separate terms; there are three separation signs here, giving four distinct terms in total."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Addition and subtraction separate the expression into 3a², −7ab, +2b and −5, which is 4 terms.', 'procedural', 'routine'),
  ('Q.G9.T2.PRACTICE.ALG-LANG.03', 'G9.ALG.LANGUAGE', 'Grade 9', 'Why is 6x² + 3x − 1 called a trinomial?', '{"type":"multiple_choice","options":{"A":"Its highest exponent is 3","B":"It contains the coefficient 3 on the middle term","C":"It has three different variables","D":"It has three unlike terms joined by addition or subtraction"},"correct_option":"D","distractor_explanations":{"A":"The highest exponent in 6x² + 3x − 1 is 2, not 3, and trinomial counts terms rather than degree.","B":"The number 3 in 3x is a coefficient; any expression with three unlike terms is a trinomial regardless of its coefficients.","C":"Only the single variable x appears in 6x² + 3x − 1. Trinomial refers to having three separate terms."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'The prefix tri- refers to the number of unlike terms: 6x², +3x and −1 are three separate terms.', 'mathematical_reasoning', 'complex'),
  ('Q.G9.T2.PRACTICE.ALG-LANG.04', 'G9.ALG.LANGUAGE', 'Grade 9', 'A learner says the constant term in 2y² − y − 8 is 8. What is the correction?', '{"type":"multiple_choice","options":{"A":"The constant term is 2 because it is written first","B":"The constant term is −1 because −y has no written number","C":"The constant term is −8 because the subtraction sign belongs to the term","D":"There is no constant term because y appears twice"},"correct_option":"C","distractor_explanations":{"A":"2 multiplies y², making it the leading coefficient rather than a constant term without a variable.","B":"−1 is the coefficient of y, whereas a constant term has no variable factor attached to it.","D":"Having variable terms does not remove a constant term; the standalone number at the end is still a constant term."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Write 2y² − y − 8 as 2y² + (−1)y + (−8). The term without a variable is −8.', 'mathematical_reasoning', 'complex'),
  ('Q.G9.T2.PRACTICE.ALG-LIKE.01', 'G9.ALG.LIKE_TERMS', 'Grade 9', 'Simplify 7x − 3y + 2x + 5y.', '{"type":"multiple_choice","options":{"A":"5x + 2y","B":"11xy","C":"9x + 2y","D":"9x − 8y"},"correct_option":"C","distractor_explanations":{"A":"Subtracting 2x from 7x reverses the + sign in front of 2x. Keep the sign written immediately before each term.","B":"x-terms and y-terms are unlike and cannot merge into an xy product term. Keep the x and y totals separate.","D":"Adding 3 and 5 ignores that −3y is negative while +5y is positive. Combine −3 + 5 carefully on a number line."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Group like terms: (7x + 2x) + (−3y + 5y) = 9x + 2y.', 'procedural', 'routine'),
  ('Q.G9.T2.PRACTICE.ALG-LIKE.02', 'G9.ALG.LIKE_TERMS', 'Grade 9', 'Simplify 4a² − 6a + a² + 2a.', '{"type":"multiple_choice","options":{"A":"5a² + 8a","B":"5a² − 4a","C":"4a² − 4a","D":"5a⁴ − 4a²"},"correct_option":"B","distractor_explanations":{"A":"Adding 6 and 2 treats −6a as positive. Start at −6 and add 2 to get −4 for the a-term.","C":"Treating +a² as having coefficient 0 drops a whole term. Remember that a² means 1a² when adding coefficients.","D":"Adding exponents applies to multiplying powers, not adding like terms. Keep the variable powers a² and a unchanged."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Combine a² terms: 4a² + 1a² = 5a². Combine a terms: −6a + 2a = −4a. Result: 5a² − 4a.', 'procedural', 'routine'),
  ('Q.G9.T2.PRACTICE.ALG-LIKE.03', 'G9.ALG.LIKE_TERMS', 'Grade 9', 'Which pair consists of like terms?', '{"type":"multiple_choice","options":{"A":"−3xy² and 7y²x","B":"4x²y and 4xy²","C":"5a and 5a²","D":"−2mn and 6mp"},"correct_option":"A","distractor_explanations":{"B":"In 4x²y the x is squared, whereas in 4xy² the y is squared. Matching exponents must sit on the same variables.","C":"Sharing a coefficient of 5 does not make terms like. Because a¹ and a² have different exponents, they cannot be added.","D":"The second variable differs (n versus p), so the variable factors do not match identically."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Multiplication is commutative, so y²x = xy². Both −3xy² and 7y²x have the identical variable part xy².', 'mathematical_reasoning', 'complex'),
  ('Q.G9.T2.PRACTICE.ALG-LIKE.04', 'G9.ALG.LIKE_TERMS', 'Grade 9', 'A learner writes 5m + 2m² = 7m³. What error was made?', '{"type":"multiple_choice","options":{"A":"The coefficients should be multiplied to give 10m³","B":"The exponent should stay 2, giving 7m²","C":"The learner should subtract the coefficients to get 3m","D":"m and m² are unlike terms because their exponents differ"},"correct_option":"D","distractor_explanations":{"A":"Multiplying coefficients and adding exponents only applies to 5m × 2m², not to an addition expression.","B":"5m has exponent 1 while 2m² has exponent 2, so their coefficients cannot be added at all.","C":"Changing addition to subtraction does not fix the issue; unlike terms remain separate in simplified form."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Addition only combines terms with identical variable powers. Because m¹ and m² have different exponents, 5m + 2m² is already simplified.', 'mathematical_reasoning', 'complex'),
  ('Q.G9.T2.PRACTICE.ALG-SUB.01', 'G9.ALG.SUBSTITUTION', 'Grade 9', 'Find the value of 3x − 7 when x = −4.', '{"type":"multiple_choice","options":{"A":"5","B":"−5","C":"−33","D":"−19"},"correct_option":"D","distractor_explanations":{"A":"Using +4 instead of −4 gives 12 − 7 = 5. Keep the negative sign when multiplying 3 by −4.","B":"Calculating −12 + 7 reverses the subtraction sign in front of 7. Subtracting 7 moves further left from −12.","C":"Evaluating 3 × (−4 − 7) places brackets that are not in 3x − 7. Multiply 3 by −4 before subtracting 7."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Substitute x = −4: 3(−4) − 7 = −12 − 7 = −19.', 'procedural', 'routine'),
  ('Q.G9.T2.PRACTICE.ALG-SUB.02', 'G9.ALG.SUBSTITUTION', 'Grade 9', 'Evaluate 2a² − 5a when a = −3.', '{"type":"multiple_choice","options":{"A":"−3","B":"51","C":"33","D":"3"},"correct_option":"C","distractor_explanations":{"A":"Writing 2(−9) + 15 treats (−3)² as negative. Squaring a negative number inside brackets gives +9.","B":"Computing (2 × −3)² = 36 multiplies before squaring. The exponent 2 applies only to a, not to 2.","D":"Calculating 18 − 15 misses that subtracting 5(−3) means adding 15. Multiply the two negatives: −5 × (−3) = +15."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Substitute a = −3: 2(−3)² − 5(−3) = 2(9) + 15 = 18 + 15 = 33.', 'procedural', 'routine'),
  ('Q.G9.T2.PRACTICE.ALG-SUB.03', 'G9.ALG.SUBSTITUTION', 'Grade 9', 'Evaluate x² − y² when x = −5 and y = −2.', '{"type":"multiple_choice","options":{"A":"9","B":"21","C":"29","D":"−21"},"correct_option":"B","distractor_explanations":{"A":"Computing (−5 − (−2))² = (−3)² = 9 squares the difference instead of finding each square separately first.","C":"Adding 25 + 4 changes the subtraction between x² and y² into addition because y is negative. Square (−2) first, then subtract.","D":"Treating (−5)² as −25 drops the brackets around −5. A negative number squared is positive."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Substitute with brackets: (−5)² − (−2)² = 25 − 4 = 21.', 'mathematical_reasoning', 'complex'),
  ('Q.G9.T2.PRACTICE.ALG-SUB.04', 'G9.ALG.SUBSTITUTION', 'Grade 9', 'Why should brackets be written around −4 when substituting p = −4 into p²?', '{"type":"multiple_choice","options":{"A":"Because (−4)² = 16, whereas −4² without brackets means −16","B":"Because brackets turn every negative answer into a positive one automatically","C":"Because without brackets p² becomes 2 × (−4)","D":"Because p² cannot be evaluated for negative numbers without brackets"},"correct_option":"A","distractor_explanations":{"B":"Brackets do not force all answers positive—for example (−4)³ = −64. They show that the negative sign is part of the base.","C":"Exponents represent repeated multiplication, not multiplying by 2; brackets ensure the sign is included in the base.","D":"Negative numbers can be squared cleanly; brackets simply clarify that −4, not 4, is being squared."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'In p², the entire value of p is squared. Writing (−4)² = (−4)(−4) = 16 prevents misreading it as −(4²) = −16.', 'mathematical_reasoning', 'complex'),
  ('Q.G9.T2.PRACTICE.ALG-DIST.01', 'G9.ALG.DISTRIBUTIVE', 'Grade 9', 'Expand 4(3x − 5).', '{"type":"multiple_choice","options":{"A":"12x + 20","B":"12x − 20","C":"12x − 5","D":"7x − 9"},"correct_option":"B","distractor_explanations":{"A":"Multiplying +4 by −5 gives a negative product, not positive. Check the signs of both factors.","C":"Multiplying 4 only by 3x leaves −5 untouched. Distribute the 4 across every term inside the bracket.","D":"Adding 4 to 3 and −5 treats distribution as addition instead of multiplication. Multiply 4 by each term."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Distribute 4 to both terms: 4(3x) + 4(−5) = 12x − 20.', 'procedural', 'routine'),
  ('Q.G9.T2.PRACTICE.ALG-DIST.02', 'G9.ALG.DISTRIBUTIVE', 'Grade 9', 'Expand −3(2y − 7).', '{"type":"multiple_choice","options":{"A":"−6y + 21","B":"−6y − 21","C":"−6y − 7","D":"6y − 21"},"correct_option":"A","distractor_explanations":{"B":"Multiplying −3 by −7 gives +21 because both factors are negative. Watch the second sign when distributing a negative.","C":"The factor −3 was distributed to 2y only and skipped −7. Multiply every term inside the bracket by −3.","D":"This reversed both signs instead of multiplying −3 × 2y = −6y and −3 × (−7) = +21."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Multiply each term by −3: (−3)(2y) + (−3)(−7) = −6y + 21.', 'procedural', 'routine'),
  ('Q.G9.T2.PRACTICE.ALG-DIST.03', 'G9.ALG.DISTRIBUTIVE', 'Grade 9', 'Expand and simplify 5(x + 2) − 2(x − 4).', '{"type":"multiple_choice","options":{"A":"3x + 2","B":"3x − 2","C":"7x + 18","D":"3x + 18"},"correct_option":"D","distractor_explanations":{"A":"Writing −2(x − 4) as −2x − 8 misses that −2 × (−4) = +8. Check the sign of the last product.","B":"Leaving the constants as 2 − 4 ignores that both 5 and −2 multiply the constants inside their brackets.","C":"Adding 5x + 2x ignores the minus sign in front of the second bracket. Combine 5x − 2x = 3x."},"feedback_source":"explicitly_authored_v3"}'::jsonb, '5(x + 2) − 2(x − 4) = 5x + 10 − 2x + 8 = 3x + 18.', 'mathematical_reasoning', 'complex'),
  ('Q.G9.T2.PRACTICE.ALG-DIST.04', 'G9.ALG.DISTRIBUTIVE', 'Grade 9', 'A learner writes 3(x + 5) = 3x + 5. What is the error?', '{"type":"multiple_choice","options":{"A":"The x and 5 should be added first to give 3(5x)","B":"Only the constant 5 should be multiplied by 3, giving x + 15","C":"The factor 3 must multiply both x and 5, giving 3x + 15","D":"The 3 should be added to x and 5 to give x + 8"},"correct_option":"C","distractor_explanations":{"A":"x and 5 are unlike terms, so they cannot be combined inside the bracket before multiplying.","B":"Distributivity multiplies every term in the bracket—both the variable term and the constant term.","D":"Brackets next to a number indicate multiplication, not addition across terms."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'The distributive law multiplies the outside factor by every term inside: 3(x) + 3(5) = 3x + 15.', 'mathematical_reasoning', 'complex'),
  ('Q.G9.T2.PRACTICE.ALG-MONO.01', 'G9.ALG.EXPAND.MONOMIAL', 'Grade 9', 'Expand 2x(3x² − 4x + 5).', '{"type":"multiple_choice","options":{"A":"5x³ − 2x² + 7x","B":"6x³ − 8x + 10x","C":"6x³ − 8x² + 10x","D":"6x² − 8x + 10"},"correct_option":"C","distractor_explanations":{"A":"Adding coefficients (2 + 3, 2 − 4, 2 + 5) instead of multiplying misapplies the distributive law.","B":"In 2x × (−4x), multiplying x¹ by x¹ gives x², not x. Check the exponent on the middle term.","D":"This multiplied the coefficients by 2 but forgot to multiply each term by x as well. Add 1 to each x-exponent."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Distribute 2x to all three terms: 2x(3x²) + 2x(−4x) + 2x(5) = 6x³ − 8x² + 10x.', 'procedural', 'routine'),
  ('Q.G9.T2.PRACTICE.ALG-MONO.02', 'G9.ALG.EXPAND.MONOMIAL', 'Grade 9', 'Expand −3a²(2a − 5b).', '{"type":"multiple_choice","options":{"A":"−6a³ + 15ab","B":"−6a³ + 15a²b","C":"−6a² + 15a²b","D":"−6a³ − 15a²b"},"correct_option":"B","distractor_explanations":{"A":"The exponent on a² cannot disappear when multiplying by −5b. Keep the full a² factor in −3a² × (−5b).","C":"Multiplying a² by a¹ adds exponents to give a³, not a². Remember that a has an exponent of 1.","D":"Both −3 and −5 are negative, so their product is +15, not −15. Recheck the second term’s sign."},"feedback_source":"explicitly_authored_v3"}'::jsonb, '(−3a²)(2a) = −6a³ and (−3a²)(−5b) = +15a²b, giving −6a³ + 15a²b.', 'procedural', 'routine'),
  ('Q.G9.T2.PRACTICE.ALG-MONO.03', 'G9.ALG.EXPAND.MONOMIAL', 'Grade 9', 'Expand and simplify x(x + 4) − 2x(x − 3).', '{"type":"multiple_choice","options":{"A":"−x² + 10x","B":"−x² − 2x","C":"3x² + 10x","D":"−x² + 4x − 6"},"correct_option":"A","distractor_explanations":{"B":"Writing −2x(x − 3) as −2x² − 6x misses that −2x × (−3) = +6x. Check the sign before combining x-terms.","C":"Adding x² + 2x² ignores the negative sign on −2x(x). Combine 1x² − 2x² = −x².","D":"This left −3 unmultiplied by x in the second bracket. Distribute −2x to both x and −3."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'x(x + 4) − 2x(x − 3) = x² + 4x − 2x² + 6x = −x² + 10x.', 'mathematical_reasoning', 'complex'),
  ('Q.G9.T2.PRACTICE.ALG-MONO.04', 'G9.ALG.EXPAND.MONOMIAL', 'Grade 9', 'Why is 3x² × 4x³ equal to 12x⁵ and not 12x⁶?', '{"type":"multiple_choice","options":{"A":"Because exponents are always added and coefficients are also added","B":"Because 3x² × 4x³ actually equals 12x⁶ by the power law","C":"Because x² and x³ are like terms so their exponents stay small","D":"Multiply the coefficients and add exponents on the same base: 2 + 3 = 5"},"correct_option":"D","distractor_explanations":{"A":"Coefficients are multiplied (3 × 4 = 12), while exponents on matching bases are added (2 + 3 = 5).","B":"The power law (x²)³ = x⁶ multiplies exponents on a single power; multiplying x² × x³ counts 2 + 3 = 5 factors of x.","C":"x² and x³ are unlike terms, yet any terms can be multiplied by multiplying coefficients and adding matching-base exponents."},"feedback_source":"explicitly_authored_v3"}'::jsonb, '3x² × 4x³ = (3 × 4)(x · x · x · x · x) = 12x⁵. Multiplying same-base powers adds exponents.', 'mathematical_reasoning', 'complex'),
  ('Q.G9.T2.PRACTICE.ALG-BINO.01', 'G9.ALG.EXPAND.BINOMIAL', 'Grade 9', 'Expand and simplify (x + 3)(x + 5).', '{"type":"multiple_choice","options":{"A":"x² + 15","B":"x² + 15x + 8","C":"2x + 8","D":"x² + 8x + 15"},"correct_option":"D","distractor_explanations":{"A":"Multiplying only x × x and 3 × 5 skips the outer 5x and inner 3x cross products. Four products are needed.","B":"This swapped the sum (3 + 5 = 8) and the product (3 × 5 = 15). The middle coefficient is the sum, and the constant is the product.","C":"Adding the two binomials instead of multiplying ignores that adjacent brackets signify multiplication."},"feedback_source":"explicitly_authored_v3"}'::jsonb, '(x + 3)(x + 5) = x² + 5x + 3x + 15 = x² + 8x + 15.', 'procedural', 'routine'),
  ('Q.G9.T2.PRACTICE.ALG-BINO.02', 'G9.ALG.EXPAND.BINOMIAL', 'Grade 9', 'Expand and simplify (2x − 1)(x + 4).', '{"type":"multiple_choice","options":{"A":"2x² + 3x − 4","B":"2x² + 7x + 4","C":"2x² + 7x − 4","D":"2x² + 9x − 4"},"correct_option":"C","distractor_explanations":{"A":"Using 4 − 1 = 3 ignores that the 2 in 2x multiplies 4 to give 8x before subtracting x.","B":"Multiplying −1 by +4 gives −4, not +4. Check the sign of the Last product.","D":"Adding 8x + 1x misses the minus sign in −1(x). Combine +8x − 1x carefully."},"feedback_source":"explicitly_authored_v3"}'::jsonb, '2x(x) + 2x(4) − 1(x) − 1(4) = 2x² + 8x − x − 4 = 2x² + 7x − 4.', 'procedural', 'routine'),
  ('Q.G9.T2.PRACTICE.ALG-BINO.03', 'G9.ALG.EXPAND.BINOMIAL', 'Grade 9', 'Expand and simplify (x − 6)(x + 6).', '{"type":"multiple_choice","options":{"A":"x² − 12x + 36","B":"x² − 36","C":"x² − 12x − 36","D":"x² + 36"},"correct_option":"B","distractor_explanations":{"A":"This is the expansion of (x − 6)², not (x − 6)(x + 6). Notice one bracket has +6 and the other has −6.","C":"The outer term is +6x and the inner term is −6x, which sum to 0 instead of −12x.","D":"Multiplying −6 by +6 gives −36, not +36. Opposite signs yield a negative constant term."},"feedback_source":"explicitly_authored_v3"}'::jsonb, '(x − 6)(x + 6) = x² + 6x − 6x − 36 = x² − 36.', 'mathematical_reasoning', 'complex'),
  ('Q.G9.T2.PRACTICE.ALG-BINO.04', 'G9.ALG.EXPAND.BINOMIAL', 'Grade 9', 'A learner expands (x + 4)(x − 3) as x² − 12. Which step was missed?', '{"type":"multiple_choice","options":{"A":"The outer and inner products −3x and +4x combine to give +x","B":"The constant should be +12 because two brackets are multiplied","C":"The x terms should multiply to 2x instead of x²","D":"The outer and inner products cancel to 0 here"},"correct_option":"A","distractor_explanations":{"B":"Multiplying +4 by −3 genuinely gives −12; the mistake is omitting the two cross terms.","C":"x × x correctly equals x²; what is missing is the sum of the outer and inner products.","D":"Outer −3x and inner +4x have different magnitudes, so they combine to +x rather than cancelling."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Full expansion: x² − 3x + 4x − 12 = x² + x − 12. Skipping the cross terms omits +x.', 'mathematical_reasoning', 'complex'),
  ('Q.G9.T2.PRACTICE.ALG-SQBIN.01', 'G9.ALG.EXPAND.BINOMIAL_SQUARE', 'Grade 9', 'Expand (x + 5)².', '{"type":"multiple_choice","options":{"A":"x² + 10x + 25","B":"x² + 25","C":"x² + 5x + 25","D":"x² + 10x + 10"},"correct_option":"A","distractor_explanations":{"B":"Squaring x and 5 separately drops the middle term 2(x)(5) = 10x. Rewrite as (x + 5)(x + 5) to see all four products.","C":"Only one cross product (5x) was included instead of both outer 5x and inner 5x. Double the product for the middle term.","D":"Doubling 5 instead of squaring 5 gives 10 for the constant term. Multiply 5 × 5 for the last term."},"feedback_source":"explicitly_authored_v3"}'::jsonb, '(x + 5)² = (x + 5)(x + 5) = x² + 5x + 5x + 25 = x² + 10x + 25.', 'procedural', 'routine'),
  ('Q.G9.T2.PRACTICE.ALG-SQBIN.02', 'G9.ALG.EXPAND.BINOMIAL_SQUARE', 'Grade 9', 'Expand (2a − 3)².', '{"type":"multiple_choice","options":{"A":"4a² − 9","B":"4a² − 6a + 9","C":"2a² − 12a + 9","D":"4a² − 12a + 9"},"correct_option":"D","distractor_explanations":{"A":"This drops the middle term and uses the wrong sign on the last term, confusing (2a − 3)² with (2a − 3)(2a + 3).","B":"Using −6a forgets to double the product (2a)(−3). Both outer and inner products equal −6a, totalling −12a.","C":"Only the variable a was squared instead of the whole term 2a. Square both 2 and a to get 4a²."},"feedback_source":"explicitly_authored_v3"}'::jsonb, '(2a − 3)² = (2a)² + 2(2a)(−3) + (−3)² = 4a² − 12a + 9.', 'procedural', 'routine'),
  ('Q.G9.T2.PRACTICE.ALG-SQBIN.03', 'G9.ALG.EXPAND.BINOMIAL_SQUARE', 'Grade 9', 'Expand and simplify (x − 4)² − x².', '{"type":"multiple_choice","options":{"A":"−16","B":"2x² − 8x + 16","C":"−8x + 16","D":"16"},"correct_option":"C","distractor_explanations":{"A":"Confusing (x − 4)² with x² − 16 loses the middle term and flips the sign of (−4)².","B":"Adding x² + x² ignores the subtraction sign in front of the trailing −x². Cancel x² − x² = 0.","D":"Expanding (x − 4)² as x² + 16 drops the −8x middle term before subtracting x²."},"feedback_source":"explicitly_authored_v3"}'::jsonb, '(x − 4)² − x² = (x² − 8x + 16) − x² = −8x + 16.', 'mathematical_reasoning', 'complex'),
  ('Q.G9.T2.PRACTICE.ALG-SQBIN.04', 'G9.ALG.EXPAND.BINOMIAL_SQUARE', 'Grade 9', 'Why is (x + 3)² not equal to x² + 9 for x = 2?', '{"type":"multiple_choice","options":{"A":"Because (x + 3)² should equal x² + 3x + 9 instead","B":"At x = 2, (2 + 3)² = 25 whereas 2² + 9 = 13; the middle term 6x is missing","C":"Because (2 + 3)² equals 10 and 2² + 9 equals 13","D":"Because exponents never work when x is positive"},"correct_option":"B","distractor_explanations":{"A":"At x = 2, x² + 3x + 9 gives 19, still short of 25. Both outer and inner 3x terms are needed, giving 6x.","C":"(2 + 3)² is 5² = 25, not 5 × 2 = 10. Squaring multiplies 5 by itself.","D":"Exponents work for every real value; the mismatch comes from omitting the 2ab = 6x term."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Testing x = 2: (2 + 3)² = 5² = 25, while 2² + 9 = 13. The difference 12 is exactly the missing middle term 6(2).', 'mathematical_reasoning', 'complex'),
  ('Q.G9.T2.PRACTICE.ALG-HCF.01', 'G9.ALG.FACTOR.COMMON', 'Grade 9', 'Factorise completely: 12x + 18.', '{"type":"multiple_choice","options":{"A":"2(6x + 9)","B":"6(2x + 18)","C":"6(2x + 3)","D":"3(4x + 6)"},"correct_option":"C","distractor_explanations":{"A":"2 is common, yet 6x + 9 still shares a factor of 3. Factorising completely requires the HCF of 12 and 18.","B":"Only 12x was divided by 6 while 18 remained undivided. Divide every term inside the bracket by the HCF.","D":"3 is a common factor, but 4x and 6 still share a factor of 2. Always pull out the highest common factor, 6."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'HCF(12, 18) = 6. Dividing each term by 6 gives 6(2x + 3).', 'procedural', 'routine'),
  ('Q.G9.T2.PRACTICE.ALG-HCF.02', 'G9.ALG.FACTOR.COMMON', 'Grade 9', 'Factorise completely: 6x²y − 9xy².', '{"type":"multiple_choice","options":{"A":"3xy(2xy − 3xy)","B":"3xy(2x − 3y)","C":"3(2x²y − 3xy²)","D":"3x²y²(2 − 3)"},"correct_option":"B","distractor_explanations":{"A":"Expanding 3xy(2xy − 3xy) gives 6x²y² − 9x²y², which has too many variables. Subtract exponents when dividing out xy.","C":"Only the numerical HCF was removed; both terms also share the variable factors x and y.","D":"You cannot take out x²y² because the first term only has y¹ and the second only has x¹. Use the lowest shared powers."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'The HCF is 3xy. Dividing 6x²y by 3xy gives 2x, and −9xy² by 3xy gives −3y, so 3xy(2x − 3y).', 'procedural', 'routine'),
  ('Q.G9.T2.PRACTICE.ALG-HCF.03', 'G9.ALG.FACTOR.COMMON', 'Grade 9', 'Factorise completely: 4a(x − 2) + 5(x − 2).', '{"type":"multiple_choice","options":{"A":"(x − 2)(4a + 5)","B":"(x − 2)²(4a + 5)","C":"4a + 5(x − 2)","D":"(x − 2)(4a − 5)"},"correct_option":"A","distractor_explanations":{"B":"A shared bracket factor is written once outside, not squared. Expanding (x − 2)²(4a + 5) would be cubic.","C":"Removing one bracket without keeping (x − 2) as a common factor changes the expression’s value.","D":"The sign before 5(x − 2) is positive, so the second factor must preserve +5 rather than −5."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Both terms share the common bracket factor (x − 2). Factoring it out leaves 4a + 5 inside the second bracket.', 'mathematical_reasoning', 'complex'),
  ('Q.G9.T2.PRACTICE.ALG-HCF.04', 'G9.ALG.FACTOR.COMMON', 'Grade 9', 'A learner writes 8x² + 4x = 4x(2x). What error was made?', '{"type":"multiple_choice","options":{"A":"The HCF of 8x² and 4x should be 2x, not 4x","B":"8x² + 4x cannot be factorised because the terms are unlike","C":"Dividing 4x by 4x leaves 4, giving 4x(2x + 4)","D":"Dividing 4x by 4x leaves 1, so the factorised form is 4x(2x + 1)"},"correct_option":"D","distractor_explanations":{"A":"4x is indeed the highest common factor; the error is dropping the +1 term inside the bracket.","B":"Unlike terms can still share common factors—both 8x² and 4x are divisible by 4x.","C":"Expanding 4x(2x + 4) produces 8x² + 16x instead of 8x² + 4x. Any non-zero term divided by itself is 1."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Check by expanding: 4x(2x) = 8x², which loses +4x. Because 4x ÷ 4x = 1, the complete factorisation is 4x(2x + 1).', 'mathematical_reasoning', 'complex'),
  ('Q.G9.T2.PRACTICE.ALG-DOTS.01', 'G9.ALG.FACTOR.DOTS', 'Grade 9', 'Factorise completely: x² − 49.', '{"type":"multiple_choice","options":{"A":"(x − 24.5)(x + 24.5)","B":"(x − 7)(x + 7)","C":"(x − 7)²","D":"(x − 49)(x + 1)"},"correct_option":"B","distractor_explanations":{"A":"Halving 49 instead of taking √49 uses the wrong operation. Find the number whose square is 49.","C":"Expanding (x − 7)² gives x² − 14x + 49, which has a middle term and +49 instead of −49. Use opposite signs.","D":"Expanding (x − 49)(x + 1) leaves a middle term −48x. Take the square root of 49 to get 7."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Since 49 = 7², x² − 49 = x² − 7² = (x − 7)(x + 7).', 'procedural', 'routine'),
  ('Q.G9.T2.PRACTICE.ALG-DOTS.02', 'G9.ALG.FACTOR.DOTS', 'Grade 9', 'Factorise completely: 9a² − 16b².', '{"type":"multiple_choice","options":{"A":"(3a − 4b)(3a + 4b)","B":"(9a − 16b)(9a + 16b)","C":"(3a − 4b)²","D":"(3a − 8b)(3a + 8b)"},"correct_option":"A","distractor_explanations":{"B":"Expanding gives 81a² − 256b². Remember to take the square roots of the coefficients 9 and 16 as well.","C":"Squaring (3a − 4b) produces 9a² − 24ab + 16b², which does not match 9a² − 16b².","D":"Halving 16 gives 8 instead of √16 = 4. Check that 4² = 16."},"feedback_source":"explicitly_authored_v3"}'::jsonb, '9a² = (3a)² and 16b² = (4b)², so 9a² − 16b² = (3a − 4b)(3a + 4b).', 'procedural', 'routine'),
  ('Q.G9.T2.PRACTICE.ALG-DOTS.03', 'G9.ALG.FACTOR.DOTS', 'Grade 9', 'Factorise completely: 2x² − 50.', '{"type":"multiple_choice","options":{"A":"2(x² − 25)","B":"(2x − 5)(2x + 5)","C":"2(x − 5)²","D":"2(x − 5)(x + 5)"},"correct_option":"D","distractor_explanations":{"A":"Pulling out the HCF 2 is a great first step, but x² − 25 is still a difference of two squares and must be factorised further.","B":"Expanding (2x − 5)(2x + 5) gives 4x² − 25, not 2x² − 50. Take out the common factor 2 first.","C":"Expanding 2(x − 5)² gives 2x² − 20x + 50, which has a middle term and +50 instead of −50."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Take out the HCF first: 2x² − 50 = 2(x² − 25) = 2(x − 5)(x + 5).', 'mathematical_reasoning', 'complex'),
  ('Q.G9.T2.PRACTICE.ALG-DOTS.04', 'G9.ALG.FACTOR.DOTS', 'Grade 9', 'Why can x² + 25 not be factorised over the real numbers using difference of two squares?', '{"type":"multiple_choice","options":{"A":"Because x² + 25 actually factorises as (x + 5)(x + 5)","B":"Because difference of two squares only works when the constant is even","C":"It is a sum of squares, and neither (x + 5)² nor (x − 5)(x + 5) expands to x² + 25","D":"Because 25 is not a perfect square"},"correct_option":"C","distractor_explanations":{"A":"(x + 5)(x + 5) expands to x² + 10x + 25, which has an extra 10x term.","B":"Parity does not matter—for example x² − 25 = (x − 5)(x + 5) works cleanly whenever the sign is subtraction.","D":"25 is the perfect square 5²; the obstacle is the plus sign between the two squares."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'DOTS requires subtraction: (x − 5)(x + 5) = x² − 25, while (x + 5)² = x² + 10x + 25. Neither equals x² + 25.', 'mathematical_reasoning', 'complex'),
  ('Q.G9.T2.PRACTICE.ALG-TRIN.01', 'G9.ALG.FACTOR.TRINOMIAL', 'Grade 9', 'Factorise: x² + 7x + 12.', '{"type":"multiple_choice","options":{"A":"(x + 1)(x + 12)","B":"(x − 3)(x − 4)","C":"(x + 3)(x + 4)","D":"(x + 2)(x + 6)"},"correct_option":"C","distractor_explanations":{"A":"1 × 12 = 12, yet 1 + 12 = 13 rather than 7. Look for a closer pair of factors of 12.","B":"Two negative constants give (−3) + (−4) = −7 for the middle term, not +7.","D":"2 × 6 = 12, but 2 + 6 = 8 instead of 7. Check that the factor pair adds to the middle coefficient 7."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'We need two numbers multiplying to +12 and adding to +7: 3 and 4. So x² + 7x + 12 = (x + 3)(x + 4).', 'procedural', 'routine'),
  ('Q.G9.T2.PRACTICE.ALG-TRIN.02', 'G9.ALG.FACTOR.TRINOMIAL', 'Grade 9', 'Factorise: x² − 5x − 14.', '{"type":"multiple_choice","options":{"A":"(x − 14)(x + 1)","B":"(x − 7)(x + 2)","C":"(x + 7)(x − 2)","D":"(x − 7)(x − 2)"},"correct_option":"B","distractor_explanations":{"A":"−14 + 1 = −13, not −5. Try the other factor pair of 14.","C":"Expanding gives x² + 5x − 14, which has +5x instead of −5x. Put the minus sign on the larger magnitude factor.","D":"Multiplying (−7)(−2) gives +14 instead of −14, and (−7) + (−2) = −9. Opposite signs are needed for −14."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Product is −14 and sum is −5. Using −7 and +2: (−7)(2) = −14 and −7 + 2 = −5, giving (x − 7)(x + 2).', 'procedural', 'routine'),
  ('Q.G9.T2.PRACTICE.ALG-TRIN.03', 'G9.ALG.FACTOR.TRINOMIAL', 'Grade 9', 'Factorise completely: 2x² − 10x + 12.', '{"type":"multiple_choice","options":{"A":"2(x − 2)(x − 3)","B":"2(x² − 5x + 6)","C":"2(x − 6)(x + 1)","D":"(2x − 2)(2x − 3)"},"correct_option":"A","distractor_explanations":{"B":"Factoring out the HCF 2 is right, but x² − 5x + 6 still factorises into two linear brackets.","C":"(−6)(+1) = −6, not +6. Because +6 is positive and −5 is negative, both numbers must be negative.","D":"Expanding gives 4x² − 10x + 6 instead of 2x² − 10x + 12. Pull the common factor 2 outside once."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Take out HCF 2: 2(x² − 5x + 6). Two numbers multiplying to +6 and adding to −5 are −2 and −3: 2(x − 2)(x − 3).', 'mathematical_reasoning', 'complex'),
  ('Q.G9.T2.PRACTICE.ALG-TRIN.04', 'G9.ALG.FACTOR.TRINOMIAL', 'Grade 9', 'A learner factorises x² − 2x − 15 as (x + 5)(x − 3). How does expanding check this?', '{"type":"multiple_choice","options":{"A":"Expanding gives x² − 2x − 15, so the learner is already correct","B":"Expanding gives x² − 8x + 15, so both signs should be negative","C":"Expanding cannot check factorisation because they are unrelated operations","D":"Expanding gives x² + 2x − 15, so the signs must swap to (x − 5)(x + 3)"},"correct_option":"D","distractor_explanations":{"A":"Check the middle terms carefully: +5x − 3x = +2x, which has the opposite sign from −2x.","B":"(+5)(−3) is −15, not +15, and +5 − 3 is +2. Only the signs on 5 and 3 need to swap.","C":"Expanding is the exact reverse of factorisation, making it the most reliable check."},"feedback_source":"explicitly_authored_v3"}'::jsonb, '(x + 5)(x − 3) = x² − 3x + 5x − 15 = x² + 2x − 15. Swapping the signs gives (x − 5)(x + 3) = x² − 2x − 15.', 'mathematical_reasoning', 'complex'),
  ('Q.G9.T2.PRACTICE.ALG-FRAC.01', 'G9.ALG.FRACTIONS.SIMPLIFY', 'Grade 9', 'Simplify (6x + 12) / 3.', '{"type":"multiple_choice","options":{"A":"6x","B":"2x + 4","C":"2x + 12","D":"6x + 4"},"correct_option":"B","distractor_explanations":{"A":"Adding 6x + 12 as if they were like terms to get 18x mixes a variable term with a constant.","C":"Only 6x was divided by 3 while +12 remained undivided. Factor out 3 from the whole numerator first: 3(2x + 4).","D":"Only 12 was divided by 3 while 6x stayed unchanged. Dividing a sum by 3 divides every term in the numerator."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Factorise the numerator: 3(2x + 4) / 3. Cancelling the common factor 3 leaves 2x + 4.', 'procedural', 'routine'),
  ('Q.G9.T2.PRACTICE.ALG-FRAC.02', 'G9.ALG.FRACTIONS.SIMPLIFY', 'Grade 9', 'Simplify (x² − 9) / (x + 3), where x ≠ −3.', '{"type":"multiple_choice","options":{"A":"x − 3","B":"x + 3","C":"x² − 3","D":"x − 9"},"correct_option":"A","distractor_explanations":{"B":"After factoring (x − 3)(x + 3), the matching factor (x + 3) cancels, leaving the remaining factor x − 3.","C":"Cancelling 9 with 3 ignores that 9 is subtracted, not multiplied by x². Factor the numerator before cancelling.","D":"Cancelling one x from x² across subtraction is invalid. Factor x² − 9 as a difference of two squares first."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Factor the numerator: (x − 3)(x + 3) / (x + 3). Cancel the common factor (x + 3) to leave x − 3.', 'procedural', 'routine'),
  ('Q.G9.T2.PRACTICE.ALG-FRAC.03', 'G9.ALG.FRACTIONS.SIMPLIFY', 'Grade 9', 'Simplify (x² + 5x + 6) / (x + 2), where x ≠ −2.', '{"type":"multiple_choice","options":{"A":"x + 4","B":"x + 2","C":"x² + 5x + 3","D":"x + 3"},"correct_option":"D","distractor_explanations":{"A":"Subtracting 2 from 6 treats cancellation as subtraction instead of division of factors. Factor the trinomial first.","B":"The denominator (x + 2) cancels with the matching (x + 2) factor in the numerator, leaving the other factor.","C":"Dividing only 6 by 2 cancels across addition. Factorise the entire numerator as (x + 2)(x + 3) first."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Factorise the numerator: (x + 2)(x + 3) / (x + 2). Cancelling (x + 2) leaves x + 3.', 'mathematical_reasoning', 'complex'),
  ('Q.G9.T2.PRACTICE.ALG-FRAC.04', 'G9.ALG.FRACTIONS.SIMPLIFY', 'Grade 9', 'A learner cancels x in (x + 6) / x to get 6. Why is this invalid?', '{"type":"multiple_choice","options":{"A":"Because algebraic fractions can never be simplified","B":"Because x + 6 must be squared before dividing by x","C":"Only common factors may cancel; testing x = 2 gives 8/2 = 4, not 6","D":"Because cancelling x should leave 1 + 6 = 7 instead"},"correct_option":"C","distractor_explanations":{"A":"Algebraic fractions simplify cleanly whenever numerator and denominator share a common factor, such as 2x/x = 2.","B":"Squaring changes the value of the expression; the real issue is cancelling a term that is added rather than multiplied.","D":"While (x + 6)/x equals 1 + 6/x, the 6 is still divided by x—so it does not equal 7 for x = 2."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'In (x + 6)/x, x is added to 6 in the numerator, not a factor of the whole numerator. Testing x = 2 gives (2 + 6)/2 = 4 ≠ 6.', 'mathematical_reasoning', 'complex'),
  ('Q.G9.T2.PRACTICE.EQN-LIN.01', 'G9.EQN.MULTI_STEP', 'Grade 9', 'Solve 5x − 8 = 17.', '{"type":"multiple_choice","options":{"A":"x = 25","B":"x = 20","C":"x = 5","D":"x = 9/5"},"correct_option":"C","distractor_explanations":{"A":"Adding 8 gives 5x = 25, but the final step of dividing both sides by 5 was left undone.","B":"Subtracting 5 from 25 instead of dividing by 5 misidentifies the inverse of multiplying by 5.","D":"Subtracting 8 from 17 instead of adding 8 uses the same operation rather than its inverse. Add 8 to both sides first."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Add 8 to both sides: 5x = 25. Divide both sides by 5: x = 5. Check: 5(5) − 8 = 17.', 'procedural', 'routine'),
  ('Q.G9.T2.PRACTICE.EQN-LIN.02', 'G9.EQN.MULTI_STEP', 'Grade 9', 'Solve 7x − 4 = 3x + 12.', '{"type":"multiple_choice","options":{"A":"x = 16","B":"x = 4","C":"x = 2","D":"x = 8/5"},"correct_option":"B","distractor_explanations":{"A":"After finding 4x = 16, remember to divide both sides by the coefficient 4.","C":"Computing 12 − 4 = 8 subtracted 4 instead of adding 4 to undo −4. Add 4 to both sides to get 4x = 16.","D":"Adding 7x + 3x = 10x combined terms across the equals sign without using an inverse operation. Subtract 3x from both sides."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Subtract 3x from both sides: 4x − 4 = 12. Add 4: 4x = 16. Divide by 4: x = 4.', 'procedural', 'routine'),
  ('Q.G9.T2.PRACTICE.EQN-LIN.03', 'G9.EQN.MULTI_STEP', 'Grade 9', 'Solve 9 − 2x = 19.', '{"type":"multiple_choice","options":{"A":"x = −5","B":"x = 5","C":"x = −14","D":"x = 14"},"correct_option":"A","distractor_explanations":{"B":"After subtracting 9, the left side is −2x, not +2x. Dividing +10 by −2 gives a negative result.","C":"Adding 9 to 19 instead of subtracting 9 ignores that 9 is positive. Undo +9 by subtracting 9 from both sides.","D":"This added 9 to 19 and dropped the negative sign on −2x. Subtract 9 first, then divide by −2."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Subtract 9 from both sides: −2x = 10. Divide by −2: x = −5. Check: 9 − 2(−5) = 9 + 10 = 19.', 'mathematical_reasoning', 'complex'),
  ('Q.G9.T2.PRACTICE.EQN-LIN.04', 'G9.EQN.MULTI_STEP', 'Grade 9', 'A learner solves 3x + 6 = 15 by dividing 3x by 3 and leaving +6 unchanged to get x + 6 = 5. What is wrong?', '{"type":"multiple_choice","options":{"A":"You can never divide an equation by 3","B":"The right-hand side 15 should have been multiplied by 3 instead","C":"The learner should add 6 to 15 before dividing by 3","D":"Dividing by 3 must apply to every term on both sides, or subtract 6 first"},"correct_option":"D","distractor_explanations":{"A":"Dividing an entire equation by 3 is valid if every term is divided: x + 2 = 5, which gives x = 3.","B":"To undo multiplication by 3, both sides are divided by 3, not multiplied.","C":"The inverse of +6 is subtracting 6, which gives 3x = 9 and x = 3."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Dividing both sides by 3 must divide +6 by 3 as well: (3x + 6)/3 = 15/3 gives x + 2 = 5, so x = 3.', 'mathematical_reasoning', 'complex'),
  ('Q.G9.T2.PRACTICE.EQN-BRAC.01', 'G9.EQN.BRACKETS', 'Grade 9', 'Solve 3(x + 4) = 27.', '{"type":"multiple_choice","options":{"A":"x = 23/3","B":"x = 13","C":"x = 15","D":"x = 5"},"correct_option":"D","distractor_explanations":{"A":"Expanding 3(x + 4) as 3x + 4 forgot to multiply 4 by 3. Either distribute to 3x + 12 or divide both sides by 3 first.","B":"Adding 4 to 9 instead of subtracting 4 reverses the inverse operation after dividing by 3.","C":"Subtracting 12 from 27 gives 3x = 15, which still needs to be divided by 3."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Divide both sides by 3: x + 4 = 9, so x = 5. (Or 3x + 12 = 27 → 3x = 15 → x = 5.)', 'procedural', 'routine'),
  ('Q.G9.T2.PRACTICE.EQN-BRAC.02', 'G9.EQN.BRACKETS', 'Grade 9', 'Solve 2(x − 3) + 5 = 11.', '{"type":"multiple_choice","options":{"A":"x = 5","B":"x = 0","C":"x = 6","D":"x = 9/2"},"correct_option":"C","distractor_explanations":{"A":"Combining −6 + 5 as +1 instead of −1 leads to 2x + 1 = 11. Check −6 + 5 carefully.","B":"Writing 2x − 6 + 5 = 11 as 2x − 11 = 11 misread −6 + 5 as −11.","D":"Expanding 2(x − 3) as 2x − 3 forgot to multiply −3 by 2. Distribute 2 to both terms inside the bracket."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Expand: 2x − 6 + 5 = 11 → 2x − 1 = 11 → 2x = 12 → x = 6. Check: 2(3) + 5 = 11.', 'procedural', 'routine'),
  ('Q.G9.T2.PRACTICE.EQN-BRAC.03', 'G9.EQN.BRACKETS', 'Grade 9', 'Solve 4(x − 1) = 2(x + 5).', '{"type":"multiple_choice","options":{"A":"x = 2","B":"x = 7","C":"x = 3","D":"x = 11/2"},"correct_option":"B","distractor_explanations":{"A":"Combining 4x + 2x = 6x added across the equals sign instead of subtracting 2x from both sides.","C":"Writing 4x − 1 = 2x + 5 failed to distribute 4 to −1 and 2 to +5. Multiply each bracket completely.","D":"Distributing only the right side (4x − 1 = 2x + 10) missed multiplying 4 × (−1)."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Expand both sides: 4x − 4 = 2x + 10. Subtract 2x: 2x − 4 = 10. Add 4: 2x = 14 → x = 7.', 'mathematical_reasoning', 'complex'),
  ('Q.G9.T2.PRACTICE.EQN-BRAC.04', 'G9.EQN.BRACKETS', 'Grade 9', 'Solve 5 − 2(x − 3) = 1.', '{"type":"multiple_choice","options":{"A":"x = 5","B":"x = 10/3","C":"x = −1","D":"x = −5"},"correct_option":"A","distractor_explanations":{"B":"Doing 5 − 2 = 3 first gives 3(x − 3) = 1, violating BODMAS. Multiplication by −2 happens before subtracting from 5.","C":"Expanding −2(x − 3) as −2x − 6 missed that −2 × (−3) = +6. Watch the double negative.","D":"After reaching −2x = −10, dividing two negatives gives a positive answer, not negative."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Expand −2(x − 3) = −2x + 6: 5 − 2x + 6 = 1 → 11 − 2x = 1 → −2x = −10 → x = 5.', 'mathematical_reasoning', 'complex'),
  ('Q.G9.T2.PRACTICE.EQN-FRAC.01', 'G9.EQN.FRACTIONS', 'Grade 9', 'Solve x/4 + 3 = 8.', '{"type":"multiple_choice","options":{"A":"x = 44","B":"x = 29","C":"x = 5/4","D":"x = 20"},"correct_option":"D","distractor_explanations":{"A":"Adding 3 to 8 instead of subtracting 3 reverses the inverse operation before multiplying by 4.","B":"Multiplying 4 × 8 = 32 but leaving +3 unmultiplied forgets that multiplying by 4 affects every term.","C":"Dividing 5 by 4 instead of multiplying by 4 applies the wrong inverse for x ÷ 4."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Subtract 3 from both sides: x/4 = 5. Multiply both sides by 4: x = 20.', 'procedural', 'routine'),
  ('Q.G9.T2.PRACTICE.EQN-FRAC.02', 'G9.EQN.FRACTIONS', 'Grade 9', 'Solve (x − 2) / 3 = 4.', '{"type":"multiple_choice","options":{"A":"x = 6","B":"x = 18","C":"x = 14","D":"x = 10"},"correct_option":"C","distractor_explanations":{"A":"Adding 2 before multiplying by 3 treats −2 as outside the fraction bar. The entire numerator x − 2 is divided by 3.","B":"Adding 2 to 4 first and then multiplying by 3 ignores that division by 3 wraps the whole numerator.","D":"Subtracting 2 from 12 instead of adding 2 reverses the inverse needed to undo −2."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Multiply both sides by 3: x − 2 = 12. Add 2 to both sides: x = 14. Check: (14 − 2)/3 = 4.', 'procedural', 'routine'),
  ('Q.G9.T2.PRACTICE.EQN-FRAC.03', 'G9.EQN.FRACTIONS', 'Grade 9', 'Solve x/2 + x/3 = 10.', '{"type":"multiple_choice","options":{"A":"x = 60","B":"x = 12","C":"x = 25","D":"x = 2"},"correct_option":"B","distractor_explanations":{"A":"After clearing denominators to get 5x = 60, remember to divide both sides by 5.","C":"Adding denominators to write 2x/5 = 10 misadds fractions. Find the LCD 6 and multiply every term by 6.","D":"Multiplying the left side by 6 to get 5x = 10 forgot to multiply the right-hand side 10 by 6 as well."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Multiply every term by LCD 6: 3x + 2x = 60 → 5x = 60 → x = 12. Check: 6 + 4 = 10.', 'mathematical_reasoning', 'complex'),
  ('Q.G9.T2.PRACTICE.EQN-FRAC.04', 'G9.EQN.FRACTIONS', 'Grade 9', 'To clear denominators in x/3 + 2 = x/2, what must be multiplied by the LCD 6?', '{"type":"multiple_choice","options":{"A":"Every term on both sides, giving 2x + 12 = 3x and x = 12","B":"Only the fraction terms x/3 and x/2, giving 2x + 2 = 3x","C":"Only the left side of the equation, giving 2x + 12 = x/2","D":"Only the denominators, giving x/18 + 2 = x/12"},"correct_option":"A","distractor_explanations":{"B":"Leaving +2 unmultiplied breaks equality because only parts of the left side were scaled by 6.","C":"Multiplying only one side destroys balance; both sides must be multiplied by 6.","D":"Multiplying denominators makes fractions smaller instead of clearing them; multiply numerators (each term) by 6."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Multiplying every term by 6 gives 6(x/3) + 6(2) = 6(x/2) → 2x + 12 = 3x → x = 12. Check: 4 + 2 = 6.', 'mathematical_reasoning', 'complex'),
  ('Q.G9.T2.PRACTICE.EQN-ZERO.01', 'G9.EQN.ZERO_PRODUCT', 'Grade 9', 'Solve (x − 4)(x + 7) = 0.', '{"type":"multiple_choice","options":{"A":"x = 28","B":"x = 4 or x = −7","C":"x = −4 or x = 7","D":"x = 4 or x = 7"},"correct_option":"B","distractor_explanations":{"A":"Multiplying 4 × 7 ignores the zero-product principle. Set each factor individually equal to zero.","C":"Reading the signs directly from the brackets reverses both solutions. Solve x − 4 = 0 and x + 7 = 0.","D":"The factor x + 7 equals 0 when x = −7, not +7. Substitute 7 into (7 + 7) to see it is 14, not 0."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Set each factor to zero: x − 4 = 0 gives x = 4, and x + 7 = 0 gives x = −7.', 'procedural', 'routine'),
  ('Q.G9.T2.PRACTICE.EQN-ZERO.02', 'G9.EQN.ZERO_PRODUCT', 'Grade 9', 'Solve x(x − 9) = 0.', '{"type":"multiple_choice","options":{"A":"x = 0 or x = 9","B":"x = 9 only","C":"x = 0 or x = −9","D":"x = 1 or x = 9"},"correct_option":"A","distractor_explanations":{"B":"Forgetting the standalone factor x drops a valid solution. When x = 0, 0(−9) = 0 also satisfies the equation.","C":"Check x − 9 = 0 by adding 9 to both sides: the second solution is +9, not −9.","D":"A standalone factor x equals 0 when x = 0, not x = 1. Test 1(1 − 9) = −8 ≠ 0."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'The two factors are x and (x − 9). Setting each to zero yields x = 0 or x = 9.', 'procedural', 'routine'),
  ('Q.G9.T2.PRACTICE.EQN-ZERO.03', 'G9.EQN.ZERO_PRODUCT', 'Grade 9', 'Solve (2x − 6)(x + 5) = 0.', '{"type":"multiple_choice","options":{"A":"x = 6 or x = −5","B":"x = −3 or x = 5","C":"x = 3 or x = 5","D":"x = 3 or x = −5"},"correct_option":"D","distractor_explanations":{"A":"In 2x − 6 = 0, adding 6 gives 2x = 6; remember to divide by 2 as well.","B":"Both signs were inverted. Test x = −3 in 2(−3) − 6 = −12 ≠ 0.","C":"Setting x + 5 = 0 gives x = −5, not +5. Check the second bracket carefully."},"feedback_source":"explicitly_authored_v3"}'::jsonb, '2x − 6 = 0 → x = 3, and x + 5 = 0 → x = −5.', 'mathematical_reasoning', 'complex'),
  ('Q.G9.T2.PRACTICE.EQN-ZERO.04', 'G9.EQN.ZERO_PRODUCT', 'Grade 9', 'A learner solves (x − 2)(x + 1) = 6 by setting x − 2 = 6 or x + 1 = 6. Why does that fail?', '{"type":"multiple_choice","options":{"A":"Because quadratic equations can only ever have one solution","B":"Because (x − 2)(x + 1) cannot be expanded","C":"The zero-product principle only works when the product equals 0, not 6","D":"Because 6 is positive, so each factor should equal −6 instead"},"correct_option":"C","distractor_explanations":{"A":"Quadratic equations often have two solutions; the issue is applying a zero-only property to 6.","B":"You must expand to x² − x − 2 = 6, rewrite as x² − x − 8 = 0, and only factorise once the right side is 0.","D":"Setting factors to −6 fails for the same reason: infinitely many pairs multiply to 6, not only 6 × 1."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Two numbers can multiply to 6 without either being 6 (for example 2 × 3 = 6). Only 0 guarantees that at least one factor must be 0.', 'mathematical_reasoning', 'complex'),
  ('Q.G9.T2.PRACTICE.EQN-FACT.01', 'G9.EQN.FACTORISED', 'Grade 9', 'Solve x² − 5x = 0.', '{"type":"multiple_choice","options":{"A":"x = 5 or x = −5","B":"x = 0 or x = 5","C":"x = 5 only","D":"x = 0 or x = −5"},"correct_option":"B","distractor_explanations":{"A":"Testing x = −5 gives (−5)² − 5(−5) = 25 + 25 = 50 ≠ 0. This is HCF factorisation, not DOTS.","C":"Dividing both sides by x loses the solution x = 0. Factorise as x(x − 5) = 0 to keep both roots.","D":"Check x − 5 = 0: adding 5 to both sides gives +5, not −5."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Factor out the common factor x: x(x − 5) = 0, so x = 0 or x = 5.', 'procedural', 'routine'),
  ('Q.G9.T2.PRACTICE.EQN-FACT.02', 'G9.EQN.FACTORISED', 'Grade 9', 'Solve x² − 16 = 0.', '{"type":"multiple_choice","options":{"A":"x = 4 or x = −4","B":"x = 4 only","C":"x = 8 or x = −8","D":"x = 16 or x = −16"},"correct_option":"A","distractor_explanations":{"B":"Taking only the positive square root misses that (−4)² − 16 = 16 − 16 = 0 as well. Factorise using DOTS.","C":"Halving 16 gives 8 instead of √16 = 4. Check that 8² = 64 ≠ 16.","D":"Remember to take the square root of 16 when factoring x² − 4² = 0."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Factorise via DOTS: (x − 4)(x + 4) = 0, giving x = 4 or x = −4.', 'procedural', 'routine'),
  ('Q.G9.T2.PRACTICE.EQN-FACT.03', 'G9.EQN.FACTORISED', 'Grade 9', 'Solve x² + 6x + 8 = 0.', '{"type":"multiple_choice","options":{"A":"x = 2 or x = 4","B":"x = −1 or x = −8","C":"x = 2 or x = −4","D":"x = −2 or x = −4"},"correct_option":"D","distractor_explanations":{"A":"The factors are (x + 2)(x + 4) = 0, so setting each bracket to 0 makes both solutions negative.","B":"1 × 8 = 8, but 1 + 8 = 9 instead of 6. Check the factor pair of 8 that sums to 6.","C":"(x − 2)(x + 4) expands to x² + 2x − 8, not x² + 6x + 8."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Factorise: (x + 2)(x + 4) = 0. Setting each factor to zero gives x = −2 or x = −4.', 'mathematical_reasoning', 'complex'),
  ('Q.G9.T2.PRACTICE.EQN-FACT.04', 'G9.EQN.FACTORISED', 'Grade 9', 'A learner solves x² = 7x by dividing both sides by x to get only x = 7. What was lost?', '{"type":"multiple_choice","options":{"A":"Nothing was lost because x = 7 is the only value that satisfies x² = 7x","B":"The solution x = 1 was lost because x ÷ x = 1","C":"Dividing by x loses the valid solution x = 0; factorise x(x − 7) = 0 instead","D":"The negative solution x = −7 was lost"},"correct_option":"C","distractor_explanations":{"A":"Test x = 0: 0² = 0 and 7(0) = 0, so 0 is a genuine second solution.","B":"Test x = 1: 1² = 1 whereas 7(1) = 7, so 1 does not satisfy the equation.","D":"Testing x = −7 gives (−7)² = 49 while 7(−7) = −49, so −7 is not a solution."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Dividing by a variable is invalid when that variable could be 0. Rearranging to x² − 7x = 0 → x(x − 7) = 0 preserves x = 0 and x = 7.', 'mathematical_reasoning', 'complex'),
  ('Q.G9.T2.PRACTICE.EQN-EXP.01', 'G9.EQN.EXPONENTIAL', 'Grade 9', 'Solve 2ˣ = 32.', '{"type":"multiple_choice","options":{"A":"x = 4","B":"x = 6","C":"x = 5","D":"x = 16"},"correct_option":"C","distractor_explanations":{"A":"2⁴ equals 16, which is one factor of 2 short of 32. Multiply by 2 once more.","B":"2⁶ equals 64, which is one factor of 2 too many. List the powers of 2 carefully.","D":"Dividing 32 by 2 treats 2ˣ as 2x. Count how many factors of 2 multiply together to make 32."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Write 32 as a power of 2: 2 × 2 × 2 × 2 × 2 = 2⁵. Thus 2ˣ = 2⁵, so x = 5.', 'procedural', 'routine'),
  ('Q.G9.T2.PRACTICE.EQN-EXP.02', 'G9.EQN.EXPONENTIAL', 'Grade 9', 'Solve 3^(x + 1) = 27.', '{"type":"multiple_choice","options":{"A":"x = 4","B":"x = 2","C":"x = 3","D":"x = 8"},"correct_option":"B","distractor_explanations":{"A":"Adding 1 to 3 instead of subtracting 1 reverses the inverse step when solving x + 1 = 3.","C":"27 = 3³ gives x + 1 = 3, not x = 3. Remember to subtract 1 from both sides to isolate x.","D":"Dividing 27 by 3 gives 9 and subtracting 1 gives 8, treating the power as 3(x + 1). Use 27 = 3³ instead."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Since 27 = 3³, we have 3^(x + 1) = 3³, so x + 1 = 3 and x = 2.', 'procedural', 'routine'),
  ('Q.G9.T2.PRACTICE.EQN-EXP.03', 'G9.EQN.EXPONENTIAL', 'Grade 9', 'Solve 5^(2x) = 1.', '{"type":"multiple_choice","options":{"A":"x = 0","B":"x = 1/2","C":"x = 1/10","D":"x = −1"},"correct_option":"A","distractor_explanations":{"B":"If x = 1/2, then 2x = 1 and 5¹ = 5 ≠ 1. Recall which exponent makes a non-zero base equal 1.","C":"Dividing 1 by 10 treats 5^(2x) as 5 × 2x. Rewrite 1 as 5⁰ instead.","D":"If x = −1, then 5⁻² = 1/25, not 1. Use the zero-exponent law 5⁰ = 1."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Because 5⁰ = 1, the equation becomes 5^(2x) = 5⁰, so 2x = 0 and x = 0.', 'mathematical_reasoning', 'complex'),
  ('Q.G9.T2.PRACTICE.EQN-EXP.04', 'G9.EQN.EXPONENTIAL', 'Grade 9', 'A learner solves 2ˣ = 16 by writing x = 16 ÷ 2 = 8. What is the correct method?', '{"type":"multiple_choice","options":{"A":"Take the square root of 16 to get x = 4","B":"Subtract 2 from 16 to get x = 14","C":"Divide 16 by 4 to get x = 4 because 2² = 4","D":"Rewrite 16 as 2⁴ so the bases match, then equate exponents to get x = 4"},"correct_option":"D","distractor_explanations":{"A":"Taking √16 happens to give 4 here, but fails in general (for example 2ˣ = 32 is not √32). Matching bases always works.","B":"Subtraction does not undo an exponent; both sides need a matching base.","C":"Dividing by 4 is not a general exponential method; rewrite 16 directly as a power of 2."},"feedback_source":"explicitly_authored_v3"}'::jsonb, '2ˣ is repeated multiplication, not 2 × x. Writing 16 = 2⁴ gives 2ˣ = 2⁴, so x = 4.', 'mathematical_reasoning', 'complex'),
  ('Q.G9.T2.PRACTICE.FUNC-IO.01', 'G9.FUNC.INPUT_OUTPUT', 'Grade 9', 'For the rule y = 4x − 3, what is the output when the input is x = 5?', '{"type":"multiple_choice","options":{"A":"23","B":"8","C":"2","D":"17"},"correct_option":"D","distractor_explanations":{"A":"Adding 3 instead of subtracting 3 gives 20 + 3 = 23. Follow the minus sign in 4x − 3.","B":"Computing 4(5 − 3) puts brackets around x − 3 that are not in the rule. Multiply 4 × 5 before subtracting 3.","C":"Solving 4x − 3 = 5 treats 5 as the output instead of the input. Substitute 5 directly for x."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Substitute x = 5 into y = 4x − 3: y = 4(5) − 3 = 20 − 3 = 17.', 'procedural', 'routine'),
  ('Q.G9.T2.PRACTICE.FUNC-IO.02', 'G9.FUNC.INPUT_OUTPUT', 'Grade 9', 'For the rule y = 3x + 2, what input x gives an output of y = 20?', '{"type":"multiple_choice","options":{"A":"x = 22/3","B":"x = 18","C":"x = 6","D":"x = 62"},"correct_option":"C","distractor_explanations":{"A":"Adding 2 to 20 instead of subtracting 2 reverses the inverse step when isolating 3x.","B":"Subtracting 2 gives 3x = 18, but the final step of dividing by 3 was omitted.","D":"Computing 3(20) + 2 substituted the output 20 for the input x. Solve 3x + 2 = 20 instead."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Set 3x + 2 = 20. Subtract 2: 3x = 18. Divide by 3: x = 6.', 'procedural', 'routine'),
  ('Q.G9.T2.PRACTICE.FUNC-IO.03', 'G9.FUNC.INPUT_OUTPUT', 'Grade 9', 'A flow diagram multiplies an input by −2 and then adds 7. What is the output for input −3?', '{"type":"multiple_choice","options":{"A":"−13","B":"13","C":"1","D":"−8"},"correct_option":"B","distractor_explanations":{"A":"Negating the final sum misses that (−2)(−3) = +6 and 6 + 7 is positive.","C":"Multiplying (−2)(−3) gives +6, not −6. Two negative factors produce a positive intermediate value before adding 7.","D":"Adding 7 to −3 first and then multiplying by −2 applies the flow diagram steps in the wrong order."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Step 1: (−3) × (−2) = 6. Step 2: 6 + 7 = 13.', 'mathematical_reasoning', 'complex'),
  ('Q.G9.T2.PRACTICE.FUNC-IO.04', 'G9.FUNC.INPUT_OUTPUT', 'Grade 9', 'Given y = 2x − 5 and y = 11, a learner computes 2(11) − 5 = 17. What error occurred?', '{"type":"multiple_choice","options":{"A":"They substituted the output 11 for the input x instead of solving 2x − 5 = 11","B":"They subtracted 5 instead of adding 5 after multiplying 2 by 11","C":"They should have divided 11 by 2 and then subtracted 5","D":"The calculation is actually correct because y and x are interchangeable"},"correct_option":"A","distractor_explanations":{"B":"Even with +5, 11 should never replace x because 11 is given as the output y.","C":"To reverse 2x − 5 = 11, undo subtracting 5 first (11 + 5 = 16), then divide by 2 to get x = 8.","D":"Input x and output y play different roles in y = 2x − 5: at x = 17, y = 29 ≠ 11."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Since y = 11 is the output, set 2x − 5 = 11 → 2x = 16 → x = 8. Putting 11 into x swaps input and output.', 'mathematical_reasoning', 'complex'),
  ('Q.G9.T2.PRACTICE.FUNC-RULE.01', 'G9.FUNC.RULE_FROM_TABLE', 'Grade 9', 'A table has (x, y) pairs (1, 5), (2, 8), (3, 11), (4, 14). Which rule fits every pair?', '{"type":"multiple_choice","options":{"A":"y = 2x + 3","B":"y = 3x + 2","C":"y = 3x + 5","D":"y = 5x"},"correct_option":"B","distractor_explanations":{"A":"At x = 2 this produces 7 instead of 8. Notice y increases by 3—not 2—each time x increases by 1.","C":"Using the first output 5 as c gives 3(1) + 5 = 8 instead of 5. Substitute (1, 5) into y = 3x + c to find c.","D":"This works only for the first pair (1, 5); at x = 2 it gives 10 instead of 8. Check every row in the table."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'y increases by 3 for each +1 in x, so y = 3x + c. At x = 1: 3(1) + c = 5 → c = 2. Check x = 4: 3(4) + 2 = 14.', 'procedural', 'routine'),
  ('Q.G9.T2.PRACTICE.FUNC-RULE.02', 'G9.FUNC.RULE_FROM_TABLE', 'Grade 9', 'A table has (x, y) pairs (0, 4), (1, 2), (2, 0), (3, −2). Which formula matches the table?', '{"type":"multiple_choice","options":{"A":"y = −2x + 4","B":"y = 2x + 4","C":"y = −2x − 4","D":"y = 4x − 2"},"correct_option":"A","distractor_explanations":{"B":"With +2x the outputs increase (4, 6, 8) rather than decrease. Notice y drops by 2 each step.","C":"At x = 0 this gives −4 instead of +4. The output at x = 0 directly gives the constant +4.","D":"Swapping the step (−2) and the starting value at x = 0 (+4) gives −2 at x = 0 instead of 4."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Each +1 in x changes y by −2, and at x = 0, y = 4. Thus y = −2x + 4.', 'procedural', 'routine'),
  ('Q.G9.T2.PRACTICE.FUNC-RULE.03', 'G9.FUNC.RULE_FROM_TABLE', 'Grade 9', 'A table has (x, y) pairs (1, 1), (2, 4), (3, 9), (4, 16). Which rule describes this relationship?', '{"type":"multiple_choice","options":{"A":"y = 2x","B":"y = 3x − 2","C":"y = 4x","D":"y = x²"},"correct_option":"D","distractor_explanations":{"A":"At x = 1, 2(1) = 2 ≠ 1, and at x = 3, 2(3) = 6 ≠ 9. Notice the differences (+3, +5, +7) are not constant.","B":"This matches (1, 1) and (2, 4) but gives 3(3) − 2 = 7 instead of 9 at x = 3. Check all four rows.","C":"4(1) = 4 ≠ 1 and 4(2) = 8 ≠ 4. Look at how each output compares with multiplying x by itself."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Each output is the square of its input: 1² = 1, 2² = 4, 3² = 9 and 4² = 16, so y = x².', 'mathematical_reasoning', 'complex'),
  ('Q.G9.T2.PRACTICE.FUNC-RULE.04', 'G9.FUNC.RULE_FROM_TABLE', 'Grade 9', 'For pairs (1, 6), (2, 10), (3, 14), why is y = 6x not the rule even though it works at x = 1?', '{"type":"multiple_choice","options":{"A":"Because the multiplier must always be smaller than 5","B":"Because y = 6x fails at x = 1 as well","C":"At x = 2, 6(2) = 12 instead of 10; the constant step +4 gives y = 4x + 2","D":"Because linear rules can never have a zero constant term"},"correct_option":"C","distractor_explanations":{"A":"Multipliers can be any real number; the coefficient is 4 specifically because y increases by 4 per step.","B":"At x = 1, 6(1) = 6 does match row 1, which is exactly why you must verify a rule on multiple rows.","D":"Direct-proportion rules like y = 6x are valid linear rules when every row matches; here row 2 fails."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Testing x = 2 in y = 6x yields 12 ≠ 10. The constant difference is +4, and 4(1) + 2 = 6, giving y = 4x + 2.', 'mathematical_reasoning', 'complex'),
  ('Q.G9.T2.PRACTICE.FUNC-EQUIV.01', 'G9.FUNC.EQUIVALENT_FORMS', 'Grade 9', 'Which formula matches the verbal rule “double the input and subtract 5”?', '{"type":"multiple_choice","options":{"A":"y = 2(x − 5)","B":"y = 5 − 2x","C":"y = x² − 5","D":"y = 2x − 5"},"correct_option":"D","distractor_explanations":{"A":"Brackets subtract 5 first and then double the result (2x − 10). The verbal rule doubles x before subtracting 5.","B":"“Subtract 5” means take 5 away from 2x, not take 2x away from 5. Subtraction order matters.","C":"“Double” means multiply by 2 (2x), whereas squaring raises x to the exponent 2."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Doubling input x gives 2x; subtracting 5 gives y = 2x − 5.', 'procedural', 'routine'),
  ('Q.G9.T2.PRACTICE.FUNC-EQUIV.02', 'G9.FUNC.EQUIVALENT_FORMS', 'Grade 9', 'Which ordered pair lies on the relationship y = 3x − 4?', '{"type":"multiple_choice","options":{"A":"(3, 4)","B":"(0, 4)","C":"(2, 2)","D":"(2, 10)"},"correct_option":"C","distractor_explanations":{"A":"The numbers 3 and 4 appear in the formula, yet at x = 3 the formula gives 3(3) − 4 = 5, not 4.","B":"At x = 0, y = 3(0) − 4 = −4, not +4. Keep the negative sign on the constant term.","D":"Evaluating 3(2) + 4 adds 4 instead of subtracting 4. Check the minus sign in 3x − 4."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Substitute x = 2: y = 3(2) − 4 = 6 − 4 = 2, so (2, 2) satisfies the equation.', 'procedural', 'routine'),
  ('Q.G9.T2.PRACTICE.FUNC-EQUIV.03', 'G9.FUNC.EQUIVALENT_FORMS', 'Grade 9', 'A straight-line graph passes through (0, 3) and (2, 7). Which ordered pair also belongs to the same linear relationship?', '{"type":"multiple_choice","options":{"A":"(4, 9)","B":"(4, 11)","C":"(4, 10)","D":"(4, 14)"},"correct_option":"B","distractor_explanations":{"A":"Adding +2 once instead of +2 for each of the two x-steps from 2 to 4 undercounts the rise.","C":"From x = 0 to x = 2, y rises by 4 (rate +2 per unit of x). Rising another 2 units in x adds 4 to 7, giving 11, not 10.","D":"Doubling both coordinates of (2, 7) assumes the line passes through (0, 0). Here the y-value at x = 0 is 3."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Between (0, 3) and (2, 7), y increases by 4 over 2 units of x (+2 per unit), so y = 2x + 3. At x = 4, y = 2(4) + 3 = 11.', 'mathematical_reasoning', 'complex'),
  ('Q.G9.T2.PRACTICE.FUNC-EQUIV.04', 'G9.FUNC.EQUIVALENT_FORMS', 'Grade 9', 'How can you prove a table and an equation represent the same linear relationship?', '{"type":"multiple_choice","options":{"A":"Substitute each table input into the equation and confirm every output matches","B":"Check that the first row of the table matches and stop there","C":"Confirm that the largest number in the table appears as a coefficient in the equation","D":"Verify that both the table and the equation use the letters x and y"},"correct_option":"A","distractor_explanations":{"B":"Different linear equations can cross at one shared point; matching one row never proves equivalence.","C":"Coefficients describe rate of change and intercept, not the maximum entry listed in a finite table.","D":"Variable names alone do not show equivalence—two completely different rules can both use x and y."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Two representations are equivalent when they define the exact same input-output mapping across every pair.', 'mathematical_reasoning', 'complex'),
  ('Q.G8.T2.PRACTICE.G8-ALG-LANG.01', 'G8-ALG-LANGUAGE-TERMS', 'Grade 8', 'In the expression 9m + 4, which symbol is the variable?', '{"type":"multiple_choice","options":{"A":"4","B":"+","C":"m","D":"9"},"correct_option":"C","distractor_explanations":{"A":"4 is a fixed constant term whose value never varies. The variable is the letter symbol.","B":"+ is an operation symbol joining two terms, not a variable representing a number.","D":"9 is the coefficient multiplying m, not the variable itself. Look for the letter representing an unknown value."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'The letter m can take different numerical values, so m is the variable.', 'procedural', 'routine'),
  ('Q.G8.T2.PRACTICE.G8-ALG-LANG.02', 'G8-ALG-LANGUAGE-TERMS', 'Grade 8', 'Write “three more than twice a number n” as an algebraic expression.', '{"type":"multiple_choice","options":{"A":"n² + 3","B":"2n + 3","C":"3n + 2","D":"2(n + 3)"},"correct_option":"B","distractor_explanations":{"A":"“Twice” means multiply by 2 (2n), whereas n² means the number squared.","C":"This writes two more than three times n, swapping the multiplier (2) and the added constant (3).","D":"Brackets double the sum n + 3 to give 2n + 6, rather than adding 3 after doubling n."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Twice n is 2n, and three more than that is 2n + 3.', 'procedural', 'routine'),
  ('Q.G8.T2.PRACTICE.G8-ALG-LANG.03', 'G8-ALG-LANGUAGE-TERMS', 'Grade 8', 'What is the coefficient of p in p − 6?', '{"type":"multiple_choice","options":{"A":"1","B":"0","C":"−6","D":"p"},"correct_option":"A","distractor_explanations":{"B":"If the coefficient were 0, then 0p = 0 and the p-term would disappear completely. A bare variable has coefficient 1.","C":"−6 is the constant term without a variable; look for the numerical factor multiplying p.","D":"p is the variable itself, whereas a coefficient is the number multiplying the variable."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Because 1 × p = p, the unwritten coefficient in front of p is 1.', 'mathematical_reasoning', 'complex'),
  ('Q.G8.T2.PRACTICE.G8-ALG-LANG.04', 'G8-ALG-LANGUAGE-TERMS', 'Grade 8', 'Why is 4x different from x⁴?', '{"type":"multiple_choice","options":{"A":"4x means x + 4, while x⁴ means 4 × x","B":"4x and x⁴ are always equal for every value of x","C":"4x is only used for positive numbers while x⁴ is only for negative numbers","D":"4x means 4 × x, while x⁴ means x multiplied by itself four times"},"correct_option":"D","distractor_explanations":{"A":"4x is multiplication (4 × x), not addition, and x⁴ is repeated multiplication of x four times.","B":"Test x = 2: 4(2) = 8 while 2⁴ = 16, proving the two expressions are not equal.","C":"Both expressions work for any real value of x; they differ in whether 4 is a coefficient or an exponent."},"feedback_source":"explicitly_authored_v3"}'::jsonb, '4x = x + x + x + x = 4 × x, whereas x⁴ = x · x · x · x. At x = 2, 4x = 8 while x⁴ = 16.', 'mathematical_reasoning', 'complex'),
  ('Q.G8.T2.PRACTICE.G8-LIKE-TERMS.01', 'G8-ALG-SIMPLIFY-LIKE-TERMS', 'Grade 8', 'Simplify 6k + 3k − 2k.', '{"type":"multiple_choice","options":{"A":"7k","B":"11k","C":"7k³","D":"7"},"correct_option":"A","distractor_explanations":{"B":"Adding 6 + 3 + 2 ignores the subtraction sign in front of 2k. Subtract 2 from 9.","C":"Adding like terms never changes the exponent on k. Keep the variable simply as k.","D":"Dropping the variable k loses what is being counted. Keep k attached to the combined coefficient."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Combine the coefficients of k: (6 + 3 − 2)k = 7k.', 'procedural', 'routine'),
  ('Q.G8.T2.PRACTICE.G8-LIKE-TERMS.02', 'G8-ALG-SIMPLIFY-LIKE-TERMS', 'Grade 8', 'Simplify 5a + 4b − 2a + b.', '{"type":"multiple_choice","options":{"A":"3a + 4b","B":"7a + 5b","C":"8ab","D":"3a + 5b"},"correct_option":"D","distractor_explanations":{"A":"Skipping +b forgets that b means 1b. Add 4b + 1b = 5b.","B":"Adding 5a + 2a ignores the minus sign directly in front of 2a. Compute 5a − 2a.","C":"a-terms and b-terms are unlike and cannot be combined into a single ab term."},"feedback_source":"explicitly_authored_v3"}'::jsonb, '(5a − 2a) + (4b + 1b) = 3a + 5b.', 'procedural', 'routine'),
  ('Q.G8.T2.PRACTICE.G8-LIKE-TERMS.03', 'G8-ALG-SIMPLIFY-LIKE-TERMS', 'Grade 8', 'Simplify 8x − 3 − 5x + 9.', '{"type":"multiple_choice","options":{"A":"13x + 6","B":"9x","C":"3x + 6","D":"3x − 12"},"correct_option":"C","distractor_explanations":{"A":"Adding 8x + 5x ignores the subtraction sign in front of 5x. Combine 8x − 5x = 3x.","B":"Merging 3x and +6 into 9x combines a variable term with a constant term.","D":"Combining −3 + 9 as −12 adds 3 and 9 with a negative sign. Start at −3 and move 9 right to +6."},"feedback_source":"explicitly_authored_v3"}'::jsonb, '(8x − 5x) + (−3 + 9) = 3x + 6.', 'mathematical_reasoning', 'complex'),
  ('Q.G8.T2.PRACTICE.G8-LIKE-TERMS.04', 'G8-ALG-SIMPLIFY-LIKE-TERMS', 'Grade 8', 'Why does 4x + 7 stay 4x + 7?', '{"type":"multiple_choice","options":{"A":"Because addition expressions can never be simplified","B":"4x has the variable x and 7 is a constant, so they are unlike terms","C":"Because 4 and 7 have no common factor","D":"Because 4x + 7 actually simplifies to 11x"},"correct_option":"B","distractor_explanations":{"A":"Addition simplifies whenever terms are like—for example 4x + 7x = 11x.","C":"Even with a common factor (such as 4x + 8), unlike terms still cannot add into one single term.","D":"Test x = 1: 4(1) + 7 = 11, but at x = 2, 4(2) + 7 = 15 while 11(2) = 22, so they are not equal."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Only terms with the same variable part can be added. Because 7 has no x factor, 4x + 7 is already in simplest form.', 'mathematical_reasoning', 'complex'),
  ('Q.G8.T2.PRACTICE.G8-LIN-INV.01', 'G8-EQ-LINEAR-INVERSES', 'Grade 8', 'Solve x + 9 = 14.', '{"type":"multiple_choice","options":{"A":"x = 5","B":"x = 23","C":"x = −5","D":"x = 14/9"},"correct_option":"A","distractor_explanations":{"B":"Adding 9 to 14 instead of subtracting 9 does not undo +9. Use the opposite operation on both sides.","C":"Computing 9 − 14 reverses the subtraction order. Subtract 9 from 14.","D":"Dividing by 9 undoes multiplication, not addition. Here 9 is added to x."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Subtract 9 from both sides: x = 14 − 9 = 5.', 'procedural', 'routine'),
  ('Q.G8.T2.PRACTICE.G8-LIN-INV.02', 'G8-EQ-LINEAR-INVERSES', 'Grade 8', 'Solve 4x = 28.', '{"type":"multiple_choice","options":{"A":"x = 24","B":"x = 112","C":"x = 32","D":"x = 7"},"correct_option":"D","distractor_explanations":{"A":"Subtracting 4 from 28 treats 4x as x + 4. Because 4 multiplies x, divide both sides by 4.","B":"Multiplying 28 by 4 applies multiplication again instead of its inverse division.","C":"Adding 4 to 28 uses an additive step instead of dividing by the coefficient 4."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Divide both sides by 4: x = 28 ÷ 4 = 7.', 'procedural', 'routine'),
  ('Q.G8.T2.PRACTICE.G8-LIN-INV.03', 'G8-EQ-LINEAR-INVERSES', 'Grade 8', 'Solve 2x − 5 = 13.', '{"type":"multiple_choice","options":{"A":"x = 18","B":"x = 16","C":"x = 9","D":"x = 4"},"correct_option":"C","distractor_explanations":{"A":"Adding 5 to both sides gives 2x = 18; don’t forget to divide both sides by 2.","B":"Subtracting 2 from 18 instead of dividing by 2 uses the wrong inverse for 2x.","D":"Subtracting 5 from 13 gives 8 instead of adding 5 to undo −5. Add 5 to both sides first."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Add 5 to both sides: 2x = 18. Divide both sides by 2: x = 9. Check: 2(9) − 5 = 13.', 'mathematical_reasoning', 'complex'),
  ('Q.G8.T2.PRACTICE.G8-LIN-INV.04', 'G8-EQ-LINEAR-INVERSES', 'Grade 8', 'Why do we add 5 to both sides when solving x − 5 = 12?', '{"type":"multiple_choice","options":{"A":"Because 5 and 12 must always be added before checking the sign","B":"Adding 5 is the inverse of subtracting 5 and keeps both sides equal","C":"Because adding 5 to the right side alone makes x smaller","D":"Because every equation must end with an addition step"},"correct_option":"B","distractor_explanations":{"A":"We add 5 specifically because −5 appears on the variable’s side, not as a blanket rule.","C":"Changing only one side breaks the equality; both sides must change identically.","D":"Equations use whichever inverse undoes the given operation—for x + 5 = 12 we subtract 5."},"feedback_source":"explicitly_authored_v3"}'::jsonb, '−5 + 5 = 0 isolates x on the left, and adding 5 to the right keeps the balance: x = 17.', 'mathematical_reasoning', 'complex'),
  ('Q.G8.T2.PRACTICE.G8-FUNC-IO.01', 'G8-FUNC-INPUT-OUTPUT', 'Grade 8', 'A flow diagram applies the rule “multiply by 3, then add 1”. What is the output for input 4?', '{"type":"multiple_choice","options":{"A":"8","B":"11","C":"13","D":"15"},"correct_option":"C","distractor_explanations":{"A":"Adding 4 + 3 + 1 treats “multiply by 3” as addition. Multiply 4 by 3 first.","B":"Subtracting 1 instead of adding 1 gives 12 − 1 = 11. Follow the +1 step.","D":"Adding 1 to 4 first and then multiplying by 3 reverses the order of the flow diagram."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Step 1: 4 × 3 = 12. Step 2: 12 + 1 = 13.', 'procedural', 'routine'),
  ('Q.G8.T2.PRACTICE.G8-FUNC-IO.02', 'G8-FUNC-INPUT-OUTPUT', 'Grade 8', 'Using the rule y = x − 6, what output matches input x = 2?', '{"type":"multiple_choice","options":{"A":"−8","B":"−4","C":"4","D":"8"},"correct_option":"B","distractor_explanations":{"A":"Treating 2 as negative gives −2 − 6 = −8. Here the input is +2.","C":"Computing 6 − 2 reverses the subtraction order. Start at 2 and subtract 6.","D":"Adding 2 + 6 ignores the minus sign in x − 6. Move 6 units left from 2."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Substitute x = 2: y = 2 − 6 = −4.', 'procedural', 'routine'),
  ('Q.G8.T2.PRACTICE.G8-FUNC-IO.03', 'G8-FUNC-INPUT-OUTPUT', 'Grade 8', 'In a flow diagram with rule “multiply by 5”, which input gives output 35?', '{"type":"multiple_choice","options":{"A":"7","B":"175","C":"30","D":"40"},"correct_option":"A","distractor_explanations":{"B":"Multiplying 35 × 5 applies the forward rule instead of reversing it. Divide 35 by 5 to find the input.","C":"Subtracting 5 from 35 uses the inverse of addition rather than the inverse of multiplication.","D":"Adding 5 to 35 moves further away from the input. Undo × 5 by dividing by 5."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'To reverse “multiply by 5”, divide the output by 5: 35 ÷ 5 = 7.', 'mathematical_reasoning', 'complex'),
  ('Q.G8.T2.PRACTICE.G8-FUNC-IO.04', 'G8-FUNC-INPUT-OUTPUT', 'Grade 8', 'How do you reverse a two-step flow diagram to find an input from an output?', '{"type":"multiple_choice","options":{"A":"Apply the same operations in the same order a second time","B":"Apply the inverse operations in the original left-to-right order","C":"Subtract the output from the input rule number","D":"Apply the inverse operations in the reverse order"},"correct_option":"D","distractor_explanations":{"A":"Repeating the forward rule scales the output further instead of returning to the input.","B":"Undoing the first step before the second step fails—test it on “× 3 then + 1” with output 13.","C":"Only the specific inverse of each operation in reverse order recovers the original input."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'Because the last operation acted most recently, undo it first, then undo the earlier operation.', 'mathematical_reasoning', 'complex'),
  ('Q.G8.T2.PRACTICE.G8-ORDERED-PAIRS.01', 'G8-GRAPH-PLOT-ORDERED-PAIRS', 'Grade 8', 'In the ordered pair (3, −2), which number is the x-coordinate?', '{"type":"multiple_choice","options":{"A":"3","B":"−2","C":"1","D":"−6"},"correct_option":"A","distractor_explanations":{"B":"−2 is the second number, which gives the vertical y-coordinate. The x-coordinate is always written first.","C":"Adding 3 + (−2) combines the two coordinates instead of reading the first entry.","D":"Multiplying the coordinates does not give the x-coordinate; read the first number directly."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'An ordered pair is always written (x, y), so the x-coordinate is 3.', 'procedural', 'routine'),
  ('Q.G8.T2.PRACTICE.G8-ORDERED-PAIRS.02', 'G8-GRAPH-PLOT-ORDERED-PAIRS', 'Grade 8', 'Where is the point (0, 5) located on the Cartesian plane?', '{"type":"multiple_choice","options":{"A":"On the positive x-axis, 5 units right of the origin","B":"At the origin (0, 0)","C":"In Quadrant I, 5 units right and 5 units up","D":"On the positive y-axis, 5 units above the origin"},"correct_option":"D","distractor_explanations":{"A":"That is the point (5, 0). Here x = 0 means no horizontal shift, and y = 5 moves up the y-axis.","B":"Only (0, 0) is at the origin; here the y-coordinate is 5 units upward.","C":"5 units right and 5 units up is (5, 5), whereas (0, 5) has x = 0."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'With x = 0 and y = 5, move 0 horizontally and 5 vertically upward, landing on the positive y-axis.', 'procedural', 'routine'),
  ('Q.G8.T2.PRACTICE.G8-ORDERED-PAIRS.03', 'G8-GRAPH-PLOT-ORDERED-PAIRS', 'Grade 8', 'Which quadrant contains the point (−4, 6)?', '{"type":"multiple_choice","options":{"A":"Quadrant III (left of the y-axis and below the x-axis)","B":"Quadrant IV (right of the y-axis and below the x-axis)","C":"Quadrant II (left of the y-axis and above the x-axis)","D":"Quadrant I (right of the y-axis and above the x-axis)"},"correct_option":"C","distractor_explanations":{"A":"Quadrant III has both coordinates negative, whereas y = 6 is positive.","B":"Quadrant IV has x > 0 and y < 0, which reverses both signs of (−4, 6).","D":"Quadrant I has both x > 0 and y > 0, whereas here x = −4 is negative."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'x = −4 moves left of the y-axis and y = 6 moves above the x-axis, placing (−4, 6) in Quadrant II.', 'mathematical_reasoning', 'complex'),
  ('Q.G8.T2.PRACTICE.G8-ORDERED-PAIRS.04', 'G8-GRAPH-PLOT-ORDERED-PAIRS', 'Grade 8', 'Why are (2, 5) and (5, 2) different points on a Cartesian plane?', '{"type":"multiple_choice","options":{"A":"They are actually the same point because 2 + 5 = 5 + 2","B":"The first number always gives horizontal movement (x) and the second gives vertical movement (y)","C":"Because the numbers 2 and 5 are prime numbers","D":"Because (2, 5) is in Quadrant I while (5, 2) is in Quadrant II"},"correct_option":"B","distractor_explanations":{"A":"Coordinates are ordered positions, not sums: (2, 5) is 2 right and 5 up, while (5, 2) is 5 right and 2 up.","C":"Order matters for every unequal pair of coordinates, whether prime or composite.","D":"Both points have positive coordinates and sit in Quadrant I, just at different positions."},"feedback_source":"explicitly_authored_v3"}'::jsonb, 'The word “ordered” means sequence matters: (2, 5) has x = 2, y = 5, while (5, 2) has x = 5, y = 2.', 'mathematical_reasoning', 'complex')
), items as (
insert into public.question_items(curriculum_version_id,item_code,source_tier,source_notes)
select curriculum.id,authored.item_code,'Odysseus_authored','Grade 9 Term 2 Sprint 2 guided practice; original Odysseus-authored question with worked solution, hint and explicitly authored distractor feedback.'
from authored join public.curriculum_versions curriculum on curriculum.grade=authored.grade and curriculum.is_active
on conflict(curriculum_version_id,item_code) do nothing returning id,item_code
)
insert into public.question_versions(question_item_id,version_number,review_status,activity_type,cognitive_level,representation,difficulty,reasoning_classification,calculator_policy,prompt,answer_config,solution,marks,material_change_note)
select item.id,1,'draft','guided_practice',authored.cognitive_level::public.caps_cognitive_level,'symbolic',case when authored.reasoning_classification='mathematical_reasoning' then 3 else 2 end,authored.reasoning_classification,'not_allowed',authored.prompt,authored.answer_config,authored.solution,1,'Grade 9 Term 2 Sprint 2 guided practice draft: requires authorised content review before learner delivery.'
from items item join authored on authored.item_code=item.item_code
on conflict(question_item_id,version_number) do nothing;

with authored(item_code,skill_code) as (
values
  ('Q.G9.T2.PRACTICE.ALG-LANG.01', 'G9.ALG.LANGUAGE'),
  ('Q.G9.T2.PRACTICE.ALG-LANG.02', 'G9.ALG.LANGUAGE'),
  ('Q.G9.T2.PRACTICE.ALG-LANG.03', 'G9.ALG.LANGUAGE'),
  ('Q.G9.T2.PRACTICE.ALG-LANG.04', 'G9.ALG.LANGUAGE'),
  ('Q.G9.T2.PRACTICE.ALG-LIKE.01', 'G9.ALG.LIKE_TERMS'),
  ('Q.G9.T2.PRACTICE.ALG-LIKE.02', 'G9.ALG.LIKE_TERMS'),
  ('Q.G9.T2.PRACTICE.ALG-LIKE.03', 'G9.ALG.LIKE_TERMS'),
  ('Q.G9.T2.PRACTICE.ALG-LIKE.04', 'G9.ALG.LIKE_TERMS'),
  ('Q.G9.T2.PRACTICE.ALG-SUB.01', 'G9.ALG.SUBSTITUTION'),
  ('Q.G9.T2.PRACTICE.ALG-SUB.02', 'G9.ALG.SUBSTITUTION'),
  ('Q.G9.T2.PRACTICE.ALG-SUB.03', 'G9.ALG.SUBSTITUTION'),
  ('Q.G9.T2.PRACTICE.ALG-SUB.04', 'G9.ALG.SUBSTITUTION'),
  ('Q.G9.T2.PRACTICE.ALG-DIST.01', 'G9.ALG.DISTRIBUTIVE'),
  ('Q.G9.T2.PRACTICE.ALG-DIST.02', 'G9.ALG.DISTRIBUTIVE'),
  ('Q.G9.T2.PRACTICE.ALG-DIST.03', 'G9.ALG.DISTRIBUTIVE'),
  ('Q.G9.T2.PRACTICE.ALG-DIST.04', 'G9.ALG.DISTRIBUTIVE'),
  ('Q.G9.T2.PRACTICE.ALG-MONO.01', 'G9.ALG.EXPAND.MONOMIAL'),
  ('Q.G9.T2.PRACTICE.ALG-MONO.02', 'G9.ALG.EXPAND.MONOMIAL'),
  ('Q.G9.T2.PRACTICE.ALG-MONO.03', 'G9.ALG.EXPAND.MONOMIAL'),
  ('Q.G9.T2.PRACTICE.ALG-MONO.04', 'G9.ALG.EXPAND.MONOMIAL'),
  ('Q.G9.T2.PRACTICE.ALG-BINO.01', 'G9.ALG.EXPAND.BINOMIAL'),
  ('Q.G9.T2.PRACTICE.ALG-BINO.02', 'G9.ALG.EXPAND.BINOMIAL'),
  ('Q.G9.T2.PRACTICE.ALG-BINO.03', 'G9.ALG.EXPAND.BINOMIAL'),
  ('Q.G9.T2.PRACTICE.ALG-BINO.04', 'G9.ALG.EXPAND.BINOMIAL'),
  ('Q.G9.T2.PRACTICE.ALG-SQBIN.01', 'G9.ALG.EXPAND.BINOMIAL_SQUARE'),
  ('Q.G9.T2.PRACTICE.ALG-SQBIN.02', 'G9.ALG.EXPAND.BINOMIAL_SQUARE'),
  ('Q.G9.T2.PRACTICE.ALG-SQBIN.03', 'G9.ALG.EXPAND.BINOMIAL_SQUARE'),
  ('Q.G9.T2.PRACTICE.ALG-SQBIN.04', 'G9.ALG.EXPAND.BINOMIAL_SQUARE'),
  ('Q.G9.T2.PRACTICE.ALG-HCF.01', 'G9.ALG.FACTOR.COMMON'),
  ('Q.G9.T2.PRACTICE.ALG-HCF.02', 'G9.ALG.FACTOR.COMMON'),
  ('Q.G9.T2.PRACTICE.ALG-HCF.03', 'G9.ALG.FACTOR.COMMON'),
  ('Q.G9.T2.PRACTICE.ALG-HCF.04', 'G9.ALG.FACTOR.COMMON'),
  ('Q.G9.T2.PRACTICE.ALG-DOTS.01', 'G9.ALG.FACTOR.DOTS'),
  ('Q.G9.T2.PRACTICE.ALG-DOTS.02', 'G9.ALG.FACTOR.DOTS'),
  ('Q.G9.T2.PRACTICE.ALG-DOTS.03', 'G9.ALG.FACTOR.DOTS'),
  ('Q.G9.T2.PRACTICE.ALG-DOTS.04', 'G9.ALG.FACTOR.DOTS'),
  ('Q.G9.T2.PRACTICE.ALG-TRIN.01', 'G9.ALG.FACTOR.TRINOMIAL'),
  ('Q.G9.T2.PRACTICE.ALG-TRIN.02', 'G9.ALG.FACTOR.TRINOMIAL'),
  ('Q.G9.T2.PRACTICE.ALG-TRIN.03', 'G9.ALG.FACTOR.TRINOMIAL'),
  ('Q.G9.T2.PRACTICE.ALG-TRIN.04', 'G9.ALG.FACTOR.TRINOMIAL'),
  ('Q.G9.T2.PRACTICE.ALG-FRAC.01', 'G9.ALG.FRACTIONS.SIMPLIFY'),
  ('Q.G9.T2.PRACTICE.ALG-FRAC.02', 'G9.ALG.FRACTIONS.SIMPLIFY'),
  ('Q.G9.T2.PRACTICE.ALG-FRAC.03', 'G9.ALG.FRACTIONS.SIMPLIFY'),
  ('Q.G9.T2.PRACTICE.ALG-FRAC.04', 'G9.ALG.FRACTIONS.SIMPLIFY'),
  ('Q.G9.T2.PRACTICE.EQN-LIN.01', 'G9.EQN.MULTI_STEP'),
  ('Q.G9.T2.PRACTICE.EQN-LIN.02', 'G9.EQN.MULTI_STEP'),
  ('Q.G9.T2.PRACTICE.EQN-LIN.03', 'G9.EQN.MULTI_STEP'),
  ('Q.G9.T2.PRACTICE.EQN-LIN.04', 'G9.EQN.MULTI_STEP'),
  ('Q.G9.T2.PRACTICE.EQN-BRAC.01', 'G9.EQN.BRACKETS'),
  ('Q.G9.T2.PRACTICE.EQN-BRAC.02', 'G9.EQN.BRACKETS'),
  ('Q.G9.T2.PRACTICE.EQN-BRAC.03', 'G9.EQN.BRACKETS'),
  ('Q.G9.T2.PRACTICE.EQN-BRAC.04', 'G9.EQN.BRACKETS'),
  ('Q.G9.T2.PRACTICE.EQN-FRAC.01', 'G9.EQN.FRACTIONS'),
  ('Q.G9.T2.PRACTICE.EQN-FRAC.02', 'G9.EQN.FRACTIONS'),
  ('Q.G9.T2.PRACTICE.EQN-FRAC.03', 'G9.EQN.FRACTIONS'),
  ('Q.G9.T2.PRACTICE.EQN-FRAC.04', 'G9.EQN.FRACTIONS'),
  ('Q.G9.T2.PRACTICE.EQN-ZERO.01', 'G9.EQN.ZERO_PRODUCT'),
  ('Q.G9.T2.PRACTICE.EQN-ZERO.02', 'G9.EQN.ZERO_PRODUCT'),
  ('Q.G9.T2.PRACTICE.EQN-ZERO.03', 'G9.EQN.ZERO_PRODUCT'),
  ('Q.G9.T2.PRACTICE.EQN-ZERO.04', 'G9.EQN.ZERO_PRODUCT'),
  ('Q.G9.T2.PRACTICE.EQN-FACT.01', 'G9.EQN.FACTORISED'),
  ('Q.G9.T2.PRACTICE.EQN-FACT.02', 'G9.EQN.FACTORISED'),
  ('Q.G9.T2.PRACTICE.EQN-FACT.03', 'G9.EQN.FACTORISED'),
  ('Q.G9.T2.PRACTICE.EQN-FACT.04', 'G9.EQN.FACTORISED'),
  ('Q.G9.T2.PRACTICE.EQN-EXP.01', 'G9.EQN.EXPONENTIAL'),
  ('Q.G9.T2.PRACTICE.EQN-EXP.02', 'G9.EQN.EXPONENTIAL'),
  ('Q.G9.T2.PRACTICE.EQN-EXP.03', 'G9.EQN.EXPONENTIAL'),
  ('Q.G9.T2.PRACTICE.EQN-EXP.04', 'G9.EQN.EXPONENTIAL'),
  ('Q.G9.T2.PRACTICE.FUNC-IO.01', 'G9.FUNC.INPUT_OUTPUT'),
  ('Q.G9.T2.PRACTICE.FUNC-IO.02', 'G9.FUNC.INPUT_OUTPUT'),
  ('Q.G9.T2.PRACTICE.FUNC-IO.03', 'G9.FUNC.INPUT_OUTPUT'),
  ('Q.G9.T2.PRACTICE.FUNC-IO.04', 'G9.FUNC.INPUT_OUTPUT'),
  ('Q.G9.T2.PRACTICE.FUNC-RULE.01', 'G9.FUNC.RULE_FROM_TABLE'),
  ('Q.G9.T2.PRACTICE.FUNC-RULE.02', 'G9.FUNC.RULE_FROM_TABLE'),
  ('Q.G9.T2.PRACTICE.FUNC-RULE.03', 'G9.FUNC.RULE_FROM_TABLE'),
  ('Q.G9.T2.PRACTICE.FUNC-RULE.04', 'G9.FUNC.RULE_FROM_TABLE'),
  ('Q.G9.T2.PRACTICE.FUNC-EQUIV.01', 'G9.FUNC.EQUIVALENT_FORMS'),
  ('Q.G9.T2.PRACTICE.FUNC-EQUIV.02', 'G9.FUNC.EQUIVALENT_FORMS'),
  ('Q.G9.T2.PRACTICE.FUNC-EQUIV.03', 'G9.FUNC.EQUIVALENT_FORMS'),
  ('Q.G9.T2.PRACTICE.FUNC-EQUIV.04', 'G9.FUNC.EQUIVALENT_FORMS'),
  ('Q.G8.T2.PRACTICE.G8-ALG-LANG.01', 'G8-ALG-LANGUAGE-TERMS'),
  ('Q.G8.T2.PRACTICE.G8-ALG-LANG.02', 'G8-ALG-LANGUAGE-TERMS'),
  ('Q.G8.T2.PRACTICE.G8-ALG-LANG.03', 'G8-ALG-LANGUAGE-TERMS'),
  ('Q.G8.T2.PRACTICE.G8-ALG-LANG.04', 'G8-ALG-LANGUAGE-TERMS'),
  ('Q.G8.T2.PRACTICE.G8-LIKE-TERMS.01', 'G8-ALG-SIMPLIFY-LIKE-TERMS'),
  ('Q.G8.T2.PRACTICE.G8-LIKE-TERMS.02', 'G8-ALG-SIMPLIFY-LIKE-TERMS'),
  ('Q.G8.T2.PRACTICE.G8-LIKE-TERMS.03', 'G8-ALG-SIMPLIFY-LIKE-TERMS'),
  ('Q.G8.T2.PRACTICE.G8-LIKE-TERMS.04', 'G8-ALG-SIMPLIFY-LIKE-TERMS'),
  ('Q.G8.T2.PRACTICE.G8-LIN-INV.01', 'G8-EQ-LINEAR-INVERSES'),
  ('Q.G8.T2.PRACTICE.G8-LIN-INV.02', 'G8-EQ-LINEAR-INVERSES'),
  ('Q.G8.T2.PRACTICE.G8-LIN-INV.03', 'G8-EQ-LINEAR-INVERSES'),
  ('Q.G8.T2.PRACTICE.G8-LIN-INV.04', 'G8-EQ-LINEAR-INVERSES'),
  ('Q.G8.T2.PRACTICE.G8-FUNC-IO.01', 'G8-FUNC-INPUT-OUTPUT'),
  ('Q.G8.T2.PRACTICE.G8-FUNC-IO.02', 'G8-FUNC-INPUT-OUTPUT'),
  ('Q.G8.T2.PRACTICE.G8-FUNC-IO.03', 'G8-FUNC-INPUT-OUTPUT'),
  ('Q.G8.T2.PRACTICE.G8-FUNC-IO.04', 'G8-FUNC-INPUT-OUTPUT'),
  ('Q.G8.T2.PRACTICE.G8-ORDERED-PAIRS.01', 'G8-GRAPH-PLOT-ORDERED-PAIRS'),
  ('Q.G8.T2.PRACTICE.G8-ORDERED-PAIRS.02', 'G8-GRAPH-PLOT-ORDERED-PAIRS'),
  ('Q.G8.T2.PRACTICE.G8-ORDERED-PAIRS.03', 'G8-GRAPH-PLOT-ORDERED-PAIRS'),
  ('Q.G8.T2.PRACTICE.G8-ORDERED-PAIRS.04', 'G8-GRAPH-PLOT-ORDERED-PAIRS')
)
insert into public.question_version_skill_links(question_version_id,skill_id,relationship_type)
select version.id,skill.id,'primary'
from authored
join public.question_items item on item.item_code=authored.item_code
join public.question_versions version on version.question_item_id=item.id and version.version_number=1
join public.curriculum_skills skill on skill.skill_code=authored.skill_code
on conflict do nothing;

with authored(item_code,hint) as (
values
  ('Q.G9.T2.PRACTICE.ALG-LANG.01', 'Include the sign written immediately in front of the x term.'),
  ('Q.G9.T2.PRACTICE.ALG-LANG.02', 'Count the pieces separated by + or − signs outside brackets.'),
  ('Q.G9.T2.PRACTICE.ALG-LANG.03', 'Focus on how many separate terms appear, not on exponents or coefficients.'),
  ('Q.G9.T2.PRACTICE.ALG-LANG.04', 'Check which term has no variable and keep the sign in front of it.'),
  ('Q.G9.T2.PRACTICE.ALG-LIKE.01', 'Collect the x-terms together and the y-terms together separately.'),
  ('Q.G9.T2.PRACTICE.ALG-LIKE.02', 'Remember that a² has an invisible coefficient of 1, and keep the exponents fixed.'),
  ('Q.G9.T2.PRACTICE.ALG-LIKE.03', 'Check both the letters and which exponent belongs to each letter.'),
  ('Q.G9.T2.PRACTICE.ALG-LIKE.04', 'Ask whether the two terms share the exact same exponent on m.'),
  ('Q.G9.T2.PRACTICE.ALG-SUB.01', 'Multiply 3 by −4 first, then subtract 7.'),
  ('Q.G9.T2.PRACTICE.ALG-SUB.02', 'Square (−3) before multiplying by 2, and watch the double negative in −5(−3).'),
  ('Q.G9.T2.PRACTICE.ALG-SUB.03', 'Find (−5)² and (−2)² separately, then subtract the second square from the first.'),
  ('Q.G9.T2.PRACTICE.ALG-SUB.04', 'Compare what the exponent 2 applies to with brackets versus without brackets.'),
  ('Q.G9.T2.PRACTICE.ALG-DIST.01', 'Multiply 4 by 3x and also multiply 4 by −5.'),
  ('Q.G9.T2.PRACTICE.ALG-DIST.02', 'Remember that a negative times a negative produces a positive term.'),
  ('Q.G9.T2.PRACTICE.ALG-DIST.03', 'Expand both brackets carefully with signs first, then collect like terms.'),
  ('Q.G9.T2.PRACTICE.ALG-DIST.04', 'Check whether every term inside the bracket was multiplied by 3.'),
  ('Q.G9.T2.PRACTICE.ALG-MONO.01', 'Multiply both the number and the x factor into all three terms.'),
  ('Q.G9.T2.PRACTICE.ALG-MONO.02', 'Track the sign and the exponent of a in each product separately.'),
  ('Q.G9.T2.PRACTICE.ALG-MONO.03', 'Expand both monomial products first, paying close attention to −2x × (−3).'),
  ('Q.G9.T2.PRACTICE.ALG-MONO.04', 'Think of x² × x³ as how many factors of x are multiplied in total.'),
  ('Q.G9.T2.PRACTICE.ALG-BINO.01', 'Compute all four products (First, Outer, Inner, Last) and combine the x-terms.'),
  ('Q.G9.T2.PRACTICE.ALG-BINO.02', 'Multiply 2x by both x and +4, then multiply −1 by both x and +4.'),
  ('Q.G9.T2.PRACTICE.ALG-BINO.03', 'Check what happens when you add the outer and inner terms +6x and −6x.'),
  ('Q.G9.T2.PRACTICE.ALG-BINO.04', 'List the four pairwise products and check which two were left out.'),
  ('Q.G9.T2.PRACTICE.ALG-SQBIN.01', 'Write (x + 5)(x + 5) and compute all four products.'),
  ('Q.G9.T2.PRACTICE.ALG-SQBIN.02', 'Square 2a, double the product of 2a and −3, and square −3.'),
  ('Q.G9.T2.PRACTICE.ALG-SQBIN.03', 'Expand (x − 4)² into all three terms first, then subtract x².'),
  ('Q.G9.T2.PRACTICE.ALG-SQBIN.04', 'Substitute x = 2 into both expressions and compare their values.'),
  ('Q.G9.T2.PRACTICE.ALG-HCF.01', 'Find the greatest integer that divides both 12 and 18, then divide both terms by it.'),
  ('Q.G9.T2.PRACTICE.ALG-HCF.02', 'Take out the HCF of the numbers and the lowest shared power of each common letter.'),
  ('Q.G9.T2.PRACTICE.ALG-HCF.03', 'Treat the entire repeated bracket (x − 2) as one shared common factor.'),
  ('Q.G9.T2.PRACTICE.ALG-HCF.04', 'Expand the learner’s answer to see which term disappeared.'),
  ('Q.G9.T2.PRACTICE.ALG-DOTS.01', 'Write 49 as a square, then use one minus bracket and one plus bracket.'),
  ('Q.G9.T2.PRACTICE.ALG-DOTS.02', 'Find the square root of both the number and the variable in each term.'),
  ('Q.G9.T2.PRACTICE.ALG-DOTS.03', 'Look for a common numerical factor before checking for perfect squares.'),
  ('Q.G9.T2.PRACTICE.ALG-DOTS.04', 'Test expanding both (x + 5)² and (x − 5)(x + 5) to compare with x² + 25.'),
  ('Q.G9.T2.PRACTICE.ALG-TRIN.01', 'List factor pairs of 12 and find the pair whose sum is 7.'),
  ('Q.G9.T2.PRACTICE.ALG-TRIN.02', 'Because −14 is negative, the two numbers have opposite signs and differ by 5.'),
  ('Q.G9.T2.PRACTICE.ALG-TRIN.03', 'Remove the common factor 2 first, then factorise the simpler trinomial inside.'),
  ('Q.G9.T2.PRACTICE.ALG-TRIN.04', 'Multiply out (x + 5)(x − 3) and compare the middle term with −2x.'),
  ('Q.G9.T2.PRACTICE.ALG-FRAC.01', 'Factorise 6x + 12 first so every term in the numerator is divided by 3.'),
  ('Q.G9.T2.PRACTICE.ALG-FRAC.02', 'Factor x² − 9 using difference of two squares before cancelling.'),
  ('Q.G9.T2.PRACTICE.ALG-FRAC.03', 'Find two numbers that multiply to 6 and add to 5 to factorise the numerator.'),
  ('Q.G9.T2.PRACTICE.ALG-FRAC.04', 'Substitute a simple number like x = 2 to test whether the fraction really equals 6.'),
  ('Q.G9.T2.PRACTICE.EQN-LIN.01', 'Undo subtracting 8 first, then undo multiplying by 5.'),
  ('Q.G9.T2.PRACTICE.EQN-LIN.02', 'Collect the x-terms on the left by subtracting 3x, and constants on the right by adding 4.'),
  ('Q.G9.T2.PRACTICE.EQN-LIN.03', 'Keep the negative sign attached to 2x after subtracting 9 from both sides.'),
  ('Q.G9.T2.PRACTICE.EQN-LIN.04', 'Check whether every term on the left-hand side was divided by 3.'),
  ('Q.G9.T2.PRACTICE.EQN-BRAC.01', 'Either expand 3(x + 4) completely or divide both sides by 3 first.'),
  ('Q.G9.T2.PRACTICE.EQN-BRAC.02', 'Expand 2(x − 3) first, then combine the constants on the left.'),
  ('Q.G9.T2.PRACTICE.EQN-BRAC.03', 'Expand both brackets completely before collecting x-terms on one side.'),
  ('Q.G9.T2.PRACTICE.EQN-BRAC.04', 'Do not compute 5 − 2 first; distribute −2 across (x − 3) first.'),
  ('Q.G9.T2.PRACTICE.EQN-FRAC.01', 'Isolate x/4 first by subtracting 3, or multiply every single term by 4.'),
  ('Q.G9.T2.PRACTICE.EQN-FRAC.02', 'Clear the denominator 3 first by multiplying both sides by 3.'),
  ('Q.G9.T2.PRACTICE.EQN-FRAC.03', 'Multiply all three terms in the equation by the LCD of 2 and 3.'),
  ('Q.G9.T2.PRACTICE.EQN-FRAC.04', 'Keep the equation balanced by scaling every single term—including the constant 2.'),
  ('Q.G9.T2.PRACTICE.EQN-ZERO.01', 'Set each bracket equal to 0 and solve two short linear equations.'),
  ('Q.G9.T2.PRACTICE.EQN-ZERO.02', 'There are two factors multiplying to 0, including the x outside the bracket.'),
  ('Q.G9.T2.PRACTICE.EQN-ZERO.03', 'Solve 2x − 6 = 0 carefully and don’t forget to divide by 2.'),
  ('Q.G9.T2.PRACTICE.EQN-ZERO.04', 'Think about whether two factors multiplying to 6 must force one of them to equal 6.'),
  ('Q.G9.T2.PRACTICE.EQN-FACT.01', 'Take out the common factor x first, then set each factor to 0.'),
  ('Q.G9.T2.PRACTICE.EQN-FACT.02', 'Factorise x² − 16 as a difference of two squares to see both solutions.'),
  ('Q.G9.T2.PRACTICE.EQN-FACT.03', 'Find two factors of +8 that add to +6, then set each bracket to 0.'),
  ('Q.G9.T2.PRACTICE.EQN-FACT.04', 'Rearrange the equation so one side is 0 and test whether 0 works in x² = 7x.'),
  ('Q.G9.T2.PRACTICE.EQN-EXP.01', 'Rewrite 32 as a power of base 2.'),
  ('Q.G9.T2.PRACTICE.EQN-EXP.02', 'Express 27 as a power of 3, then set the two exponents equal.'),
  ('Q.G9.T2.PRACTICE.EQN-EXP.03', 'Write 1 as a power of 5 using the zero-exponent law.'),
  ('Q.G9.T2.PRACTICE.EQN-EXP.04', 'Explain how 2ˣ differs from 2x and write 16 as a power of 2.'),
  ('Q.G9.T2.PRACTICE.FUNC-IO.01', 'Replace x with 5 and follow the order of operations.'),
  ('Q.G9.T2.PRACTICE.FUNC-IO.02', 'Put 20 in place of y and undo +2, then undo ×3.'),
  ('Q.G9.T2.PRACTICE.FUNC-IO.03', 'Follow the two operations in exact order and watch the double negative.'),
  ('Q.G9.T2.PRACTICE.FUNC-IO.04', 'Check which variable 11 was assigned to in the problem statement.'),
  ('Q.G9.T2.PRACTICE.FUNC-RULE.01', 'Find how much y increases each time x grows by 1, then test at x = 1.'),
  ('Q.G9.T2.PRACTICE.FUNC-RULE.02', 'Check both the direction of change in y and the value of y when x = 0.'),
  ('Q.G9.T2.PRACTICE.FUNC-RULE.03', 'Check whether the differences between outputs are constant or growing, and compare y to x × x.'),
  ('Q.G9.T2.PRACTICE.FUNC-RULE.04', 'Test the proposed formula on x = 2 and x = 3, not just x = 1.'),
  ('Q.G9.T2.PRACTICE.FUNC-EQUIV.01', 'Translate “double the input” first, then apply “subtract 5” to that result.'),
  ('Q.G9.T2.PRACTICE.FUNC-EQUIV.02', 'Substitute the x-value of each ordered pair into 3x − 4 and check whether it equals y.'),
  ('Q.G9.T2.PRACTICE.FUNC-EQUIV.03', 'Find the rule y = mx + c from the two given points, then evaluate at x = 4.'),
  ('Q.G9.T2.PRACTICE.FUNC-EQUIV.04', 'Think about what must be true for every (x, y) row in the table when tested in the equation.'),
  ('Q.G8.T2.PRACTICE.G8-ALG-LANG.01', 'Look for the letter that stands in place of a changing number.'),
  ('Q.G8.T2.PRACTICE.G8-ALG-LANG.02', 'Write “twice n” first, then add 3 to it.'),
  ('Q.G8.T2.PRACTICE.G8-ALG-LANG.03', 'Ask what number multiplies p without changing its value.'),
  ('Q.G8.T2.PRACTICE.G8-ALG-LANG.04', 'Compare a coefficient in front of x with an exponent written above x.'),
  ('Q.G8.T2.PRACTICE.G8-LIKE-TERMS.01', 'Add 6 and 3, then subtract 2, keeping k unchanged.'),
  ('Q.G8.T2.PRACTICE.G8-LIKE-TERMS.02', 'Group the a-terms together and the b-terms together, remembering b = 1b.'),
  ('Q.G8.T2.PRACTICE.G8-LIKE-TERMS.03', 'Combine 8x − 5x first, then combine −3 + 9.'),
  ('Q.G8.T2.PRACTICE.G8-LIKE-TERMS.04', 'Check whether 4x and 7 have the same variable part.'),
  ('Q.G8.T2.PRACTICE.G8-LIN-INV.01', 'Undo adding 9 by performing its inverse operation on both sides.'),
  ('Q.G8.T2.PRACTICE.G8-LIN-INV.02', 'Undo multiplying by 4 using division.'),
  ('Q.G8.T2.PRACTICE.G8-LIN-INV.03', 'Undo subtracting 5 first, then divide by 2.'),
  ('Q.G8.T2.PRACTICE.G8-LIN-INV.04', 'Think about both undoing −5 and keeping the equation balanced.'),
  ('Q.G8.T2.PRACTICE.G8-FUNC-IO.01', 'Multiply the input by 3 first, then add 1.'),
  ('Q.G8.T2.PRACTICE.G8-FUNC-IO.02', 'Start at 2 on the number line and move 6 steps to the left.'),
  ('Q.G8.T2.PRACTICE.G8-FUNC-IO.03', 'Use the inverse of multiplying by 5 on the output 35.'),
  ('Q.G8.T2.PRACTICE.G8-FUNC-IO.04', 'Think about putting on socks then shoes: which one comes off first?'),
  ('Q.G8.T2.PRACTICE.G8-ORDERED-PAIRS.01', 'Read the first coordinate in (x, y).'),
  ('Q.G8.T2.PRACTICE.G8-ORDERED-PAIRS.02', 'Check which coordinate is 0 and which direction the non-zero coordinate moves.'),
  ('Q.G8.T2.PRACTICE.G8-ORDERED-PAIRS.03', 'Check the sign of x (left/right) and the sign of y (up/down) separately.'),
  ('Q.G8.T2.PRACTICE.G8-ORDERED-PAIRS.04', 'Trace the horizontal and vertical steps from the origin for each pair.')
)
insert into public.question_hints(question_version_id,hint_level,prompt)
select version.id,1,authored.hint
from authored
join public.question_items item on item.item_code=authored.item_code
join public.question_versions version on version.question_item_id=item.id and version.version_number=1
on conflict(question_version_id,hint_level) do update set prompt=excluded.prompt;

with authored(code,skill_code,title,description) as (
values
  ('A.G9.T2.ALG-LANG', 'G9.ALG.LANGUAGE', 'Algebraic language and polynomial structure: short practice', 'Four focused questions for algebraic language and polynomial structure. Start independently, use an optional hint, then read the explanation.'),
  ('A.G9.T2.ALG-LIKE', 'G9.ALG.LIKE_TERMS', 'Identifying and combining like terms: short practice', 'Four focused questions for identifying and combining like terms. Start independently, use an optional hint, then read the explanation.'),
  ('A.G9.T2.ALG-SUB', 'G9.ALG.SUBSTITUTION', 'Substituting values into algebraic expressions: short practice', 'Four focused questions for substituting values into algebraic expressions. Start independently, use an optional hint, then read the explanation.'),
  ('A.G9.T2.ALG-DIST', 'G9.ALG.DISTRIBUTIVE', 'Applying the distributive property: short practice', 'Four focused questions for applying the distributive property. Start independently, use an optional hint, then read the explanation.'),
  ('A.G9.T2.ALG-MONO', 'G9.ALG.EXPAND.MONOMIAL', 'Multiplying a monomial by a polynomial: short practice', 'Four focused questions for multiplying a monomial by a polynomial. Start independently, use an optional hint, then read the explanation.'),
  ('A.G9.T2.ALG-BINO', 'G9.ALG.EXPAND.BINOMIAL', 'Expanding the product of two binomials: short practice', 'Four focused questions for expanding the product of two binomials. Start independently, use an optional hint, then read the explanation.'),
  ('A.G9.T2.ALG-SQBIN', 'G9.ALG.EXPAND.BINOMIAL_SQUARE', 'Squaring a binomial: short practice', 'Four focused questions for squaring a binomial. Start independently, use an optional hint, then read the explanation.'),
  ('A.G9.T2.ALG-HCF', 'G9.ALG.FACTOR.COMMON', 'Factorising by highest common factor: short practice', 'Four focused questions for factorising by highest common factor. Start independently, use an optional hint, then read the explanation.'),
  ('A.G9.T2.ALG-DOTS', 'G9.ALG.FACTOR.DOTS', 'Factorising a difference of two squares: short practice', 'Four focused questions for factorising a difference of two squares. Start independently, use an optional hint, then read the explanation.'),
  ('A.G9.T2.ALG-TRIN', 'G9.ALG.FACTOR.TRINOMIAL', 'Factorising quadratic trinomials: short practice', 'Four focused questions for factorising quadratic trinomials. Start independently, use an optional hint, then read the explanation.'),
  ('A.G9.T2.ALG-FRAC', 'G9.ALG.FRACTIONS.SIMPLIFY', 'Simplifying algebraic fractions by factorisation: short practice', 'Four focused questions for simplifying algebraic fractions by factorisation. Start independently, use an optional hint, then read the explanation.'),
  ('A.G9.T2.EQN-LIN', 'G9.EQN.MULTI_STEP', 'Solving linear equations: short practice', 'Four focused questions for solving linear equations. Start independently, use an optional hint, then read the explanation.'),
  ('A.G9.T2.EQN-BRAC', 'G9.EQN.BRACKETS', 'Solving linear equations with brackets: short practice', 'Four focused questions for solving linear equations with brackets. Start independently, use an optional hint, then read the explanation.'),
  ('A.G9.T2.EQN-FRAC', 'G9.EQN.FRACTIONS', 'Solving linear equations with fractions: short practice', 'Four focused questions for solving linear equations with fractions. Start independently, use an optional hint, then read the explanation.'),
  ('A.G9.T2.EQN-ZERO', 'G9.EQN.ZERO_PRODUCT', 'Using the zero-product principle: short practice', 'Four focused questions for using the zero-product principle. Start independently, use an optional hint, then read the explanation.'),
  ('A.G9.T2.EQN-FACT', 'G9.EQN.FACTORISED', 'Solving equations by factorisation: short practice', 'Four focused questions for solving equations by factorisation. Start independently, use an optional hint, then read the explanation.'),
  ('A.G9.T2.EQN-EXP', 'G9.EQN.EXPONENTIAL', 'Solving simple exponential equations: short practice', 'Four focused questions for solving simple exponential equations. Start independently, use an optional hint, then read the explanation.'),
  ('A.G9.T2.FUNC-IO', 'G9.FUNC.INPUT_OUTPUT', 'Determining inputs and outputs of a function: short practice', 'Four focused questions for determining inputs and outputs of a function. Start independently, use an optional hint, then read the explanation.'),
  ('A.G9.T2.FUNC-RULE', 'G9.FUNC.RULE_FROM_TABLE', 'Determining a functional rule from a table: short practice', 'Four focused questions for determining a functional rule from a table. Start independently, use an optional hint, then read the explanation.'),
  ('A.G9.T2.FUNC-EQUIV', 'G9.FUNC.EQUIVALENT_FORMS', 'Equivalent representations of a relationship: short practice', 'Four focused questions for equivalent representations of a relationship. Start independently, use an optional hint, then read the explanation.'),
  ('A.G8.T2.G8-ALG-LANG', 'G8-ALG-LANGUAGE-TERMS', 'Grade 8 bridge: algebraic language and terms: short practice', 'Four focused questions for grade 8 bridge: algebraic language and terms. Start independently, use an optional hint, then read the explanation.'),
  ('A.G8.T2.G8-LIKE-TERMS', 'G8-ALG-SIMPLIFY-LIKE-TERMS', 'Grade 8 bridge: simplifying like terms: short practice', 'Four focused questions for grade 8 bridge: simplifying like terms. Start independently, use an optional hint, then read the explanation.'),
  ('A.G8.T2.G8-LIN-INV', 'G8-EQ-LINEAR-INVERSES', 'Grade 8 bridge: solving simple linear equations: short practice', 'Four focused questions for grade 8 bridge: solving simple linear equations. Start independently, use an optional hint, then read the explanation.'),
  ('A.G8.T2.G8-FUNC-IO', 'G8-FUNC-INPUT-OUTPUT', 'Grade 8 bridge: flow diagrams and input-output rules: short practice', 'Four focused questions for grade 8 bridge: flow diagrams and input-output rules. Start independently, use an optional hint, then read the explanation.'),
  ('A.G8.T2.G8-ORDERED-PAIRS', 'G8-GRAPH-PLOT-ORDERED-PAIRS', 'Grade 8 bridge: ordered pairs on the Cartesian plane: short practice', 'Four focused questions for grade 8 bridge: ordered pairs on the cartesian plane. Start independently, use an optional hint, then read the explanation.')
)
insert into public.learning_activity_templates(curriculum_version_id,target_skill_id,code,title,description,source_tier,review_status,review_notes)
select curriculum.id,skill.id,authored.code,authored.title,authored.description,'Odysseus_authored','draft','Grade 9 Term 2 Sprint 2 guided practice activity. Approve only after every linked question has passed content review.'
from authored
join public.curriculum_skills skill on skill.skill_code=authored.skill_code
join public.curriculum_versions curriculum on curriculum.subject_id=skill.subject_id and curriculum.grade=skill.grade and curriculum.is_active
on conflict(curriculum_version_id,code) do update set title=excluded.title,description=excluded.description
where public.learning_activity_templates.review_status in ('draft','rejected');

with authored(activity_code,stage_type,sequence_number,learner_instruction) as (
values
  ('A.G9.T2.ALG-LANG', 'guided_practice', 1, 'Start with the first question. Use a hint only if you need one.'),
  ('A.G9.T2.ALG-LANG', 'independent_practice', 2, 'Now apply the idea independently and check the feedback carefully.'),
  ('A.G9.T2.ALG-LIKE', 'guided_practice', 1, 'Start with the first question. Use a hint only if you need one.'),
  ('A.G9.T2.ALG-LIKE', 'independent_practice', 2, 'Now apply the idea independently and check the feedback carefully.'),
  ('A.G9.T2.ALG-SUB', 'guided_practice', 1, 'Start with the first question. Use a hint only if you need one.'),
  ('A.G9.T2.ALG-SUB', 'independent_practice', 2, 'Now apply the idea independently and check the feedback carefully.'),
  ('A.G9.T2.ALG-DIST', 'guided_practice', 1, 'Start with the first question. Use a hint only if you need one.'),
  ('A.G9.T2.ALG-DIST', 'independent_practice', 2, 'Now apply the idea independently and check the feedback carefully.'),
  ('A.G9.T2.ALG-MONO', 'guided_practice', 1, 'Start with the first question. Use a hint only if you need one.'),
  ('A.G9.T2.ALG-MONO', 'independent_practice', 2, 'Now apply the idea independently and check the feedback carefully.'),
  ('A.G9.T2.ALG-BINO', 'guided_practice', 1, 'Start with the first question. Use a hint only if you need one.'),
  ('A.G9.T2.ALG-BINO', 'independent_practice', 2, 'Now apply the idea independently and check the feedback carefully.'),
  ('A.G9.T2.ALG-SQBIN', 'guided_practice', 1, 'Start with the first question. Use a hint only if you need one.'),
  ('A.G9.T2.ALG-SQBIN', 'independent_practice', 2, 'Now apply the idea independently and check the feedback carefully.'),
  ('A.G9.T2.ALG-HCF', 'guided_practice', 1, 'Start with the first question. Use a hint only if you need one.'),
  ('A.G9.T2.ALG-HCF', 'independent_practice', 2, 'Now apply the idea independently and check the feedback carefully.'),
  ('A.G9.T2.ALG-DOTS', 'guided_practice', 1, 'Start with the first question. Use a hint only if you need one.'),
  ('A.G9.T2.ALG-DOTS', 'independent_practice', 2, 'Now apply the idea independently and check the feedback carefully.'),
  ('A.G9.T2.ALG-TRIN', 'guided_practice', 1, 'Start with the first question. Use a hint only if you need one.'),
  ('A.G9.T2.ALG-TRIN', 'independent_practice', 2, 'Now apply the idea independently and check the feedback carefully.'),
  ('A.G9.T2.ALG-FRAC', 'guided_practice', 1, 'Start with the first question. Use a hint only if you need one.'),
  ('A.G9.T2.ALG-FRAC', 'independent_practice', 2, 'Now apply the idea independently and check the feedback carefully.'),
  ('A.G9.T2.EQN-LIN', 'guided_practice', 1, 'Start with the first question. Use a hint only if you need one.'),
  ('A.G9.T2.EQN-LIN', 'independent_practice', 2, 'Now apply the idea independently and check the feedback carefully.'),
  ('A.G9.T2.EQN-BRAC', 'guided_practice', 1, 'Start with the first question. Use a hint only if you need one.'),
  ('A.G9.T2.EQN-BRAC', 'independent_practice', 2, 'Now apply the idea independently and check the feedback carefully.'),
  ('A.G9.T2.EQN-FRAC', 'guided_practice', 1, 'Start with the first question. Use a hint only if you need one.'),
  ('A.G9.T2.EQN-FRAC', 'independent_practice', 2, 'Now apply the idea independently and check the feedback carefully.'),
  ('A.G9.T2.EQN-ZERO', 'guided_practice', 1, 'Start with the first question. Use a hint only if you need one.'),
  ('A.G9.T2.EQN-ZERO', 'independent_practice', 2, 'Now apply the idea independently and check the feedback carefully.'),
  ('A.G9.T2.EQN-FACT', 'guided_practice', 1, 'Start with the first question. Use a hint only if you need one.'),
  ('A.G9.T2.EQN-FACT', 'independent_practice', 2, 'Now apply the idea independently and check the feedback carefully.'),
  ('A.G9.T2.EQN-EXP', 'guided_practice', 1, 'Start with the first question. Use a hint only if you need one.'),
  ('A.G9.T2.EQN-EXP', 'independent_practice', 2, 'Now apply the idea independently and check the feedback carefully.'),
  ('A.G9.T2.FUNC-IO', 'guided_practice', 1, 'Start with the first question. Use a hint only if you need one.'),
  ('A.G9.T2.FUNC-IO', 'independent_practice', 2, 'Now apply the idea independently and check the feedback carefully.'),
  ('A.G9.T2.FUNC-RULE', 'guided_practice', 1, 'Start with the first question. Use a hint only if you need one.'),
  ('A.G9.T2.FUNC-RULE', 'independent_practice', 2, 'Now apply the idea independently and check the feedback carefully.'),
  ('A.G9.T2.FUNC-EQUIV', 'guided_practice', 1, 'Start with the first question. Use a hint only if you need one.'),
  ('A.G9.T2.FUNC-EQUIV', 'independent_practice', 2, 'Now apply the idea independently and check the feedback carefully.'),
  ('A.G8.T2.G8-ALG-LANG', 'guided_practice', 1, 'Start with the first question. Use a hint only if you need one.'),
  ('A.G8.T2.G8-ALG-LANG', 'independent_practice', 2, 'Now apply the idea independently and check the feedback carefully.'),
  ('A.G8.T2.G8-LIKE-TERMS', 'guided_practice', 1, 'Start with the first question. Use a hint only if you need one.'),
  ('A.G8.T2.G8-LIKE-TERMS', 'independent_practice', 2, 'Now apply the idea independently and check the feedback carefully.'),
  ('A.G8.T2.G8-LIN-INV', 'guided_practice', 1, 'Start with the first question. Use a hint only if you need one.'),
  ('A.G8.T2.G8-LIN-INV', 'independent_practice', 2, 'Now apply the idea independently and check the feedback carefully.'),
  ('A.G8.T2.G8-FUNC-IO', 'guided_practice', 1, 'Start with the first question. Use a hint only if you need one.'),
  ('A.G8.T2.G8-FUNC-IO', 'independent_practice', 2, 'Now apply the idea independently and check the feedback carefully.'),
  ('A.G8.T2.G8-ORDERED-PAIRS', 'guided_practice', 1, 'Start with the first question. Use a hint only if you need one.'),
  ('A.G8.T2.G8-ORDERED-PAIRS', 'independent_practice', 2, 'Now apply the idea independently and check the feedback carefully.')
)
insert into public.learning_activity_stages(learning_activity_template_id,stage_type,sequence_number,learner_instruction)
select activity.id,authored.stage_type::public.learning_activity_stage_type,authored.sequence_number,authored.learner_instruction
from authored
join public.learning_activity_templates activity on activity.code=authored.activity_code
on conflict(learning_activity_template_id,sequence_number) do update set stage_type=excluded.stage_type,learner_instruction=excluded.learner_instruction;

with authored(activity_code,stage_sequence,item_code,display_order) as (
values
  ('A.G9.T2.ALG-LANG', 1, 'Q.G9.T2.PRACTICE.ALG-LANG.01', 1),
  ('A.G9.T2.ALG-LANG', 1, 'Q.G9.T2.PRACTICE.ALG-LANG.02', 2),
  ('A.G9.T2.ALG-LANG', 2, 'Q.G9.T2.PRACTICE.ALG-LANG.03', 1),
  ('A.G9.T2.ALG-LANG', 2, 'Q.G9.T2.PRACTICE.ALG-LANG.04', 2),
  ('A.G9.T2.ALG-LIKE', 1, 'Q.G9.T2.PRACTICE.ALG-LIKE.01', 1),
  ('A.G9.T2.ALG-LIKE', 1, 'Q.G9.T2.PRACTICE.ALG-LIKE.02', 2),
  ('A.G9.T2.ALG-LIKE', 2, 'Q.G9.T2.PRACTICE.ALG-LIKE.03', 1),
  ('A.G9.T2.ALG-LIKE', 2, 'Q.G9.T2.PRACTICE.ALG-LIKE.04', 2),
  ('A.G9.T2.ALG-SUB', 1, 'Q.G9.T2.PRACTICE.ALG-SUB.01', 1),
  ('A.G9.T2.ALG-SUB', 1, 'Q.G9.T2.PRACTICE.ALG-SUB.02', 2),
  ('A.G9.T2.ALG-SUB', 2, 'Q.G9.T2.PRACTICE.ALG-SUB.03', 1),
  ('A.G9.T2.ALG-SUB', 2, 'Q.G9.T2.PRACTICE.ALG-SUB.04', 2),
  ('A.G9.T2.ALG-DIST', 1, 'Q.G9.T2.PRACTICE.ALG-DIST.01', 1),
  ('A.G9.T2.ALG-DIST', 1, 'Q.G9.T2.PRACTICE.ALG-DIST.02', 2),
  ('A.G9.T2.ALG-DIST', 2, 'Q.G9.T2.PRACTICE.ALG-DIST.03', 1),
  ('A.G9.T2.ALG-DIST', 2, 'Q.G9.T2.PRACTICE.ALG-DIST.04', 2),
  ('A.G9.T2.ALG-MONO', 1, 'Q.G9.T2.PRACTICE.ALG-MONO.01', 1),
  ('A.G9.T2.ALG-MONO', 1, 'Q.G9.T2.PRACTICE.ALG-MONO.02', 2),
  ('A.G9.T2.ALG-MONO', 2, 'Q.G9.T2.PRACTICE.ALG-MONO.03', 1),
  ('A.G9.T2.ALG-MONO', 2, 'Q.G9.T2.PRACTICE.ALG-MONO.04', 2),
  ('A.G9.T2.ALG-BINO', 1, 'Q.G9.T2.PRACTICE.ALG-BINO.01', 1),
  ('A.G9.T2.ALG-BINO', 1, 'Q.G9.T2.PRACTICE.ALG-BINO.02', 2),
  ('A.G9.T2.ALG-BINO', 2, 'Q.G9.T2.PRACTICE.ALG-BINO.03', 1),
  ('A.G9.T2.ALG-BINO', 2, 'Q.G9.T2.PRACTICE.ALG-BINO.04', 2),
  ('A.G9.T2.ALG-SQBIN', 1, 'Q.G9.T2.PRACTICE.ALG-SQBIN.01', 1),
  ('A.G9.T2.ALG-SQBIN', 1, 'Q.G9.T2.PRACTICE.ALG-SQBIN.02', 2),
  ('A.G9.T2.ALG-SQBIN', 2, 'Q.G9.T2.PRACTICE.ALG-SQBIN.03', 1),
  ('A.G9.T2.ALG-SQBIN', 2, 'Q.G9.T2.PRACTICE.ALG-SQBIN.04', 2),
  ('A.G9.T2.ALG-HCF', 1, 'Q.G9.T2.PRACTICE.ALG-HCF.01', 1),
  ('A.G9.T2.ALG-HCF', 1, 'Q.G9.T2.PRACTICE.ALG-HCF.02', 2),
  ('A.G9.T2.ALG-HCF', 2, 'Q.G9.T2.PRACTICE.ALG-HCF.03', 1),
  ('A.G9.T2.ALG-HCF', 2, 'Q.G9.T2.PRACTICE.ALG-HCF.04', 2),
  ('A.G9.T2.ALG-DOTS', 1, 'Q.G9.T2.PRACTICE.ALG-DOTS.01', 1),
  ('A.G9.T2.ALG-DOTS', 1, 'Q.G9.T2.PRACTICE.ALG-DOTS.02', 2),
  ('A.G9.T2.ALG-DOTS', 2, 'Q.G9.T2.PRACTICE.ALG-DOTS.03', 1),
  ('A.G9.T2.ALG-DOTS', 2, 'Q.G9.T2.PRACTICE.ALG-DOTS.04', 2),
  ('A.G9.T2.ALG-TRIN', 1, 'Q.G9.T2.PRACTICE.ALG-TRIN.01', 1),
  ('A.G9.T2.ALG-TRIN', 1, 'Q.G9.T2.PRACTICE.ALG-TRIN.02', 2),
  ('A.G9.T2.ALG-TRIN', 2, 'Q.G9.T2.PRACTICE.ALG-TRIN.03', 1),
  ('A.G9.T2.ALG-TRIN', 2, 'Q.G9.T2.PRACTICE.ALG-TRIN.04', 2),
  ('A.G9.T2.ALG-FRAC', 1, 'Q.G9.T2.PRACTICE.ALG-FRAC.01', 1),
  ('A.G9.T2.ALG-FRAC', 1, 'Q.G9.T2.PRACTICE.ALG-FRAC.02', 2),
  ('A.G9.T2.ALG-FRAC', 2, 'Q.G9.T2.PRACTICE.ALG-FRAC.03', 1),
  ('A.G9.T2.ALG-FRAC', 2, 'Q.G9.T2.PRACTICE.ALG-FRAC.04', 2),
  ('A.G9.T2.EQN-LIN', 1, 'Q.G9.T2.PRACTICE.EQN-LIN.01', 1),
  ('A.G9.T2.EQN-LIN', 1, 'Q.G9.T2.PRACTICE.EQN-LIN.02', 2),
  ('A.G9.T2.EQN-LIN', 2, 'Q.G9.T2.PRACTICE.EQN-LIN.03', 1),
  ('A.G9.T2.EQN-LIN', 2, 'Q.G9.T2.PRACTICE.EQN-LIN.04', 2),
  ('A.G9.T2.EQN-BRAC', 1, 'Q.G9.T2.PRACTICE.EQN-BRAC.01', 1),
  ('A.G9.T2.EQN-BRAC', 1, 'Q.G9.T2.PRACTICE.EQN-BRAC.02', 2),
  ('A.G9.T2.EQN-BRAC', 2, 'Q.G9.T2.PRACTICE.EQN-BRAC.03', 1),
  ('A.G9.T2.EQN-BRAC', 2, 'Q.G9.T2.PRACTICE.EQN-BRAC.04', 2),
  ('A.G9.T2.EQN-FRAC', 1, 'Q.G9.T2.PRACTICE.EQN-FRAC.01', 1),
  ('A.G9.T2.EQN-FRAC', 1, 'Q.G9.T2.PRACTICE.EQN-FRAC.02', 2),
  ('A.G9.T2.EQN-FRAC', 2, 'Q.G9.T2.PRACTICE.EQN-FRAC.03', 1),
  ('A.G9.T2.EQN-FRAC', 2, 'Q.G9.T2.PRACTICE.EQN-FRAC.04', 2),
  ('A.G9.T2.EQN-ZERO', 1, 'Q.G9.T2.PRACTICE.EQN-ZERO.01', 1),
  ('A.G9.T2.EQN-ZERO', 1, 'Q.G9.T2.PRACTICE.EQN-ZERO.02', 2),
  ('A.G9.T2.EQN-ZERO', 2, 'Q.G9.T2.PRACTICE.EQN-ZERO.03', 1),
  ('A.G9.T2.EQN-ZERO', 2, 'Q.G9.T2.PRACTICE.EQN-ZERO.04', 2),
  ('A.G9.T2.EQN-FACT', 1, 'Q.G9.T2.PRACTICE.EQN-FACT.01', 1),
  ('A.G9.T2.EQN-FACT', 1, 'Q.G9.T2.PRACTICE.EQN-FACT.02', 2),
  ('A.G9.T2.EQN-FACT', 2, 'Q.G9.T2.PRACTICE.EQN-FACT.03', 1),
  ('A.G9.T2.EQN-FACT', 2, 'Q.G9.T2.PRACTICE.EQN-FACT.04', 2),
  ('A.G9.T2.EQN-EXP', 1, 'Q.G9.T2.PRACTICE.EQN-EXP.01', 1),
  ('A.G9.T2.EQN-EXP', 1, 'Q.G9.T2.PRACTICE.EQN-EXP.02', 2),
  ('A.G9.T2.EQN-EXP', 2, 'Q.G9.T2.PRACTICE.EQN-EXP.03', 1),
  ('A.G9.T2.EQN-EXP', 2, 'Q.G9.T2.PRACTICE.EQN-EXP.04', 2),
  ('A.G9.T2.FUNC-IO', 1, 'Q.G9.T2.PRACTICE.FUNC-IO.01', 1),
  ('A.G9.T2.FUNC-IO', 1, 'Q.G9.T2.PRACTICE.FUNC-IO.02', 2),
  ('A.G9.T2.FUNC-IO', 2, 'Q.G9.T2.PRACTICE.FUNC-IO.03', 1),
  ('A.G9.T2.FUNC-IO', 2, 'Q.G9.T2.PRACTICE.FUNC-IO.04', 2),
  ('A.G9.T2.FUNC-RULE', 1, 'Q.G9.T2.PRACTICE.FUNC-RULE.01', 1),
  ('A.G9.T2.FUNC-RULE', 1, 'Q.G9.T2.PRACTICE.FUNC-RULE.02', 2),
  ('A.G9.T2.FUNC-RULE', 2, 'Q.G9.T2.PRACTICE.FUNC-RULE.03', 1),
  ('A.G9.T2.FUNC-RULE', 2, 'Q.G9.T2.PRACTICE.FUNC-RULE.04', 2),
  ('A.G9.T2.FUNC-EQUIV', 1, 'Q.G9.T2.PRACTICE.FUNC-EQUIV.01', 1),
  ('A.G9.T2.FUNC-EQUIV', 1, 'Q.G9.T2.PRACTICE.FUNC-EQUIV.02', 2),
  ('A.G9.T2.FUNC-EQUIV', 2, 'Q.G9.T2.PRACTICE.FUNC-EQUIV.03', 1),
  ('A.G9.T2.FUNC-EQUIV', 2, 'Q.G9.T2.PRACTICE.FUNC-EQUIV.04', 2),
  ('A.G8.T2.G8-ALG-LANG', 1, 'Q.G8.T2.PRACTICE.G8-ALG-LANG.01', 1),
  ('A.G8.T2.G8-ALG-LANG', 1, 'Q.G8.T2.PRACTICE.G8-ALG-LANG.02', 2),
  ('A.G8.T2.G8-ALG-LANG', 2, 'Q.G8.T2.PRACTICE.G8-ALG-LANG.03', 1),
  ('A.G8.T2.G8-ALG-LANG', 2, 'Q.G8.T2.PRACTICE.G8-ALG-LANG.04', 2),
  ('A.G8.T2.G8-LIKE-TERMS', 1, 'Q.G8.T2.PRACTICE.G8-LIKE-TERMS.01', 1),
  ('A.G8.T2.G8-LIKE-TERMS', 1, 'Q.G8.T2.PRACTICE.G8-LIKE-TERMS.02', 2),
  ('A.G8.T2.G8-LIKE-TERMS', 2, 'Q.G8.T2.PRACTICE.G8-LIKE-TERMS.03', 1),
  ('A.G8.T2.G8-LIKE-TERMS', 2, 'Q.G8.T2.PRACTICE.G8-LIKE-TERMS.04', 2),
  ('A.G8.T2.G8-LIN-INV', 1, 'Q.G8.T2.PRACTICE.G8-LIN-INV.01', 1),
  ('A.G8.T2.G8-LIN-INV', 1, 'Q.G8.T2.PRACTICE.G8-LIN-INV.02', 2),
  ('A.G8.T2.G8-LIN-INV', 2, 'Q.G8.T2.PRACTICE.G8-LIN-INV.03', 1),
  ('A.G8.T2.G8-LIN-INV', 2, 'Q.G8.T2.PRACTICE.G8-LIN-INV.04', 2),
  ('A.G8.T2.G8-FUNC-IO', 1, 'Q.G8.T2.PRACTICE.G8-FUNC-IO.01', 1),
  ('A.G8.T2.G8-FUNC-IO', 1, 'Q.G8.T2.PRACTICE.G8-FUNC-IO.02', 2),
  ('A.G8.T2.G8-FUNC-IO', 2, 'Q.G8.T2.PRACTICE.G8-FUNC-IO.03', 1),
  ('A.G8.T2.G8-FUNC-IO', 2, 'Q.G8.T2.PRACTICE.G8-FUNC-IO.04', 2),
  ('A.G8.T2.G8-ORDERED-PAIRS', 1, 'Q.G8.T2.PRACTICE.G8-ORDERED-PAIRS.01', 1),
  ('A.G8.T2.G8-ORDERED-PAIRS', 1, 'Q.G8.T2.PRACTICE.G8-ORDERED-PAIRS.02', 2),
  ('A.G8.T2.G8-ORDERED-PAIRS', 2, 'Q.G8.T2.PRACTICE.G8-ORDERED-PAIRS.03', 1),
  ('A.G8.T2.G8-ORDERED-PAIRS', 2, 'Q.G8.T2.PRACTICE.G8-ORDERED-PAIRS.04', 2)
)
insert into public.learning_activity_stage_questions(learning_activity_stage_id,question_version_id,display_order)
select stage.id,version.id,authored.display_order
from authored
join public.learning_activity_templates activity on activity.code=authored.activity_code
join public.learning_activity_stages stage on stage.learning_activity_template_id=activity.id and stage.sequence_number=authored.stage_sequence
join public.question_items item on item.item_code=authored.item_code
join public.question_versions version on version.question_item_id=item.id and version.version_number=1
on conflict(learning_activity_stage_id,question_version_id) do update set display_order=excluded.display_order;

create or replace function public.get_grade9_term2_content_qa()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.content_admin_required();
  return jsonb_build_object(
    'lessons', coalesce((
      select jsonb_agg(jsonb_build_object(
        'skillCode', skill.skill_code,
        'status', content.review_status,
        'hasObjective', nullif(btrim(coalesce(content.learning_objective, '')), '') is not null,
        'hasMisconception', nullif(btrim(coalesce(content.common_misconception, '')), '') is not null
      ) order by skill.grade, skill.skill_code)
      from public.learning_skill_content content
      join public.curriculum_skills skill on skill.id = content.curriculum_skill_id
      where skill.skill_code like 'G9.ALG.%'
         or skill.skill_code like 'G9.EQN.%'
         or skill.skill_code like 'G9.FUNC.%'
         or skill.skill_code in (
           'G8-ALG-LANGUAGE-TERMS',
           'G8-ALG-SIMPLIFY-LIKE-TERMS',
           'G8-EQ-LINEAR-INVERSES',
           'G8-FUNC-INPUT-OUTPUT',
           'G8-GRAPH-PLOT-ORDERED-PAIRS'
         )
    ), '[]'::jsonb),
    'practice', coalesce((
      select jsonb_agg(jsonb_build_object(
        'activityCode', activity.code,
        'status', activity.review_status,
        'questionCount', (
          select count(*)
          from public.learning_activity_stage_questions link
          join public.learning_activity_stages stage on stage.id = link.learning_activity_stage_id
          where stage.learning_activity_template_id = activity.id
        ),
        'unapprovedQuestionCount', (
          select count(*)
          from public.learning_activity_stage_questions link
          join public.learning_activity_stages stage on stage.id = link.learning_activity_stage_id
          join public.question_versions version on version.id = link.question_version_id
          where stage.learning_activity_template_id = activity.id
            and version.review_status <> 'approved'
        )
      ) order by activity.code)
      from public.learning_activity_templates activity
      where activity.code like 'A.G9.T2.%' or activity.code like 'A.G8.T2.%'
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.get_grade9_term2_content_qa() from public, anon;
grant execute on function public.get_grade9_term2_content_qa() to authenticated;
