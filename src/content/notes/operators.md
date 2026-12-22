# Operators

## Arithmetic operators

```python
7 + 2     # 9
7 - 2     # 5
7 * 2     # 14
7 / 2     # 3.5   always a float
7 // 2    # 3     divides and rounds down
7 % 2     # 1     the remainder
7 ** 2    # 49    power
```

With negative numbers, `//` still rounds down.

```python
-7 // 2   # -4
-7 % 2    # 1
```

## Assignment operators

```python
x = 5
x += 2     # same as x = x + 2
x -= 1     # x = x - 1
x *= 3     # x = x * 3
x //= 4    # x = x // 4
x **= 2    # x = x ** 2
x %= 5     # x = x % 5
```

`/=`, `&=`, `|=`, `^=`, `<<=` and `>>=` work the same way.

## Assign several values

```python
a, b = 1, 2
a, b = b, a    # swaps them
```

## Comparison operators

The answer is always `True` or `False`.

```python
5 == 5    # True    equal
5 != 3    # True    not equal
5 > 3     # True
5 < 3     # False
5 >= 5    # True
5 <= 4    # False
1 < 5 < 10    # True    both must be true
```

`=` stores a value. `==` compares two values.

## Logical operators

```python
True and False    # False   both must be true
True or False     # True    at least one must be true
not True          # False   the opposite
```

`and` and `or` stop as soon as the answer is known, so the second part may never run.

```python
nums = []
if nums and nums[0] > 0:    # no error when nums is empty
    print("starts above zero")
```

## Membership operators

```python
2 in [1, 2, 3]        # True
"z" not in "hello"    # True
```

## Identity operators

`is` checks for the very same object, not just an equal one. Use it with `None`.

```python
a = [1, 2]
b = [1, 2]
a == b    # True
a is b    # False

result = None
result is None        # True
result is not None    # False
```

## Bitwise operators

These work on the bits of whole numbers. Here 6 is `110` and 3 is `011`.

```python
6 & 3     # 2     and: bits in both
6 | 3     # 7     or: bits in either
6 ^ 3     # 5     xor: bits in only one
~6        # -7    not: flips every bit
6 << 1    # 12    shift left, doubles
6 >> 1    # 3     shift right, halves
bin(6)    # '0b110'
```

## Assign inside an expression

`:=` stores a value and uses it at once.

```python
if (n := len("hello")) > 3:
    print(n)    # 5
```

## Change the type

```python
int("25")      # 25
int(7.9)       # 7       cuts off the decimals
float("2.5")   # 2.5
str(25)        # '25'
```

## Which operator goes first

From first to last:

1. `()`
2. `**`
3. `-x`, `~x`
4. `*`, `/`, `//`, `%`
5. `+`, `-`
6. `<<`, `>>`
7. `&`, then `^`, then `|`
8. `==`, `!=`, `<`, `>`, `<=`, `>=`, `in`, `is`
9. `not`, then `and`, then `or`

```python
2 + 3 * 4      # 14
(2 + 3) * 4    # 20
```
