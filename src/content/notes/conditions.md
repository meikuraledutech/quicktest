# Conditional statements

A conditional statement runs code only when something is true. The indented lines belong to it.

## if

```python
age = 20
if age >= 18:
    print("adult")
```

## if and else

```python
n = 7
if n % 2 == 0:
    print("even")
else:
    print("odd")
```

## if, elif and else

Python checks from the top and runs only the first one that is true.

```python
heat = 24
if heat >= 35:
    print("hot")
elif heat >= 20:
    print("warm")
else:
    print("cold")
```

## Join conditions

```python
age = 20
has_ticket = True
if age >= 18 and has_ticket:
    print("come in")
if age < 5 or age > 60:
    print("free")
if not has_ticket:
    print("buy a ticket")
```

## if inside if

```python
n = 12
if n > 0:
    if n % 2 == 0:
        print("positive and even")
```

## if on one line

```python
n = 7
kind = "even" if n % 2 == 0 else "odd"
```

## What counts as false

`False`, `None`, `0`, `0.0`, `""`, `[]`, `{}`, `()` and `set()` count as false. Everything else counts as true.

```python
name = ""
if not name:
    print("no name")
```

## match

Compares one value with several. `_` matches anything else.

```python
day = "sun"
match day:
    case "sat" | "sun":
        print("weekend")
    case _:
        print("weekday")
```

## Do nothing

A block can't be empty, so use `pass`.

```python
if n > 0:
    pass
```
