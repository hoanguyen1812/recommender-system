import math
import struct

# V8's Math.log is a port of fdlibm's e_log.c and differs from the C runtime's log by one ulp for some inputs.
LN2_HIGH = 6.93147180369123816490e-01
LN2_LOW = 1.90821492927058770002e-10
TWO_TO_54 = 1.80143985094819840000e16
LG1 = 6.666666666666735130e-01
LG2 = 3.999999999940941908e-01
LG3 = 2.857142874366239149e-01
LG4 = 2.222219843214978396e-01
LG5 = 1.818357216161805012e-01
LG6 = 1.531383769920937332e-01
LG7 = 1.479819860511658591e-01
SMALLEST_NORMAL_HIGH_WORD = 0x00100000
INFINITY_HIGH_WORD = 0x7FF00000
MANTISSA_HIGH_BITS = 0x000FFFFF
EXPONENT_BIAS = 1023


def high_and_low_words(value: float) -> tuple[int, int]:
    low, high = struct.unpack("<Ii", struct.pack("<d", value))
    return high, low


def with_high_word(value: float, high: int) -> float:
    _old_high, low = high_and_low_words(value)
    return struct.unpack("<d", struct.pack("<Ii", low, high))[0]


def log_near_one(f: float, k: int) -> float:
    if f == 0:
        if k == 0:
            return 0.0
        return k * LN2_HIGH + k * LN2_LOW
    r = f * f * (0.5 - 0.33333333333333333 * f)
    if k == 0:
        return f - r
    return k * LN2_HIGH - ((r - k * LN2_LOW) - f)


def log_polynomial(f: float, k: int, mantissa_high: int) -> float:
    s = f / (2.0 + f)
    z = s * s
    w = z * z
    t1 = w * (LG2 + w * (LG4 + w * LG6))
    t2 = z * (LG1 + w * (LG3 + w * (LG5 + w * LG7)))
    r = t2 + t1
    uses_half_square = ((mantissa_high - 0x6147A) | (0x6B851 - mantissa_high)) > 0
    if uses_half_square:
        half_square = 0.5 * f * f
        if k == 0:
            return f - (half_square - s * (half_square + r))
        return k * LN2_HIGH - ((half_square - (s * (half_square + r) + k * LN2_LOW)) - f)
    if k == 0:
        return f - s * (f - r)
    return k * LN2_HIGH - ((s * (f - r) - k * LN2_LOW) - f)


def js_log(x: float) -> float:
    high, low = high_and_low_words(x)
    k = 0
    if high < SMALLEST_NORMAL_HIGH_WORD:
        if (high & 0x7FFFFFFF) | low == 0:
            return -math.inf
        if high < 0:
            return math.nan
        k -= 54
        x *= TWO_TO_54
        high, _low = high_and_low_words(x)
    if high >= INFINITY_HIGH_WORD:
        return x + x
    k += (high >> 20) - EXPONENT_BIAS
    mantissa_high = high & MANTISSA_HIGH_BITS
    halving_bit = (mantissa_high + 0x95F64) & 0x100000
    x = with_high_word(x, mantissa_high | (halving_bit ^ 0x3FF00000))
    k += halving_bit >> 20
    f = x - 1.0
    if (MANTISSA_HIGH_BITS & (2 + mantissa_high)) < 3:
        return log_near_one(f, k)
    return log_polynomial(f, k, mantissa_high)
