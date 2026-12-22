# Printing

`print` shows values on the screen.

## Print text and values

```python
print("Hello")        # Hello
print(5 + 3)          # 8
print("Age:", 21)     # Age: 21
print()               # an empty line
```

## Choose what goes between values (sep)

`sep` is a space unless you change it.

```python
print(1, 2, 3, sep=", ")          # 1, 2, 3
print("22", "12", "2026", sep="-")   # 22-12-2026
```

## Stay on the same line (end)

Each `print` ends with a new line unless you change `end`.

```python
print("a", end=" ")
print("b")
# a b
```

## Print with an f-string

Put `f` before the quotes, and values inside `{}`.

```python
name = "Asha"
age = 21
print(f"{name} is {age}")          # Asha is 21
print(f"Next year: {age + 1}")     # Next year: 22
print(f"{age=}")                   # age=21
```

## Join and repeat text

```python
print("sun" + "day")    # sunday
print("ha" * 3)         # hahaha
```

## Format numbers

```python
print(f"{3.14159:.2f}")     # 3.14
print(f"{1234567:,}")       # 1,234,567
print(f"{7:03}")            # 007
print(f"{0.256:.1%}")       # 25.6%
```

## Line up text

The number is the width. `<` is left, `>` is right and `^` is the middle.

```python
print(f"[{'hi':<6}]")    # [hi    ]
print(f"[{'hi':>6}]")    # [    hi]
print(f"[{'hi':^6}]")    # [  hi  ]
```

## Print with format and %

Older ways, which you may see in other code.

```python
print("{} is {}".format("Ravi", 19))   # Ravi is 19
print("%s is %d" % ("Ravi", 19))       # Ravi is 19
```

## Special characters

`\n` is a new line, `\t` is a tab and `\\` is one backslash. Put `r` before the quotes to turn them off.

```python
print("one\ntwo")
# one
# two
print("She said \"hi\"")    # She said "hi"
print(r"C:\new")            # C:\new
```

## Print many lines

```python
print("""first
second""")
# first
# second
```

## Print a list

`*` prints the items without the brackets.

```python
nums = [1, 2, 3]
print(nums)              # [1, 2, 3]
print(*nums)             # 1 2 3
print(*nums, sep=", ")   # 1, 2, 3
```

## print is not return

`print` only shows a value. `return` gives it back to the code that called the function. Some questions ask you to print and others to return, so read which one is needed.
