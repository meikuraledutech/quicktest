# Sets

A set holds each value only once, in no particular order.

## Make a set

```python
empty = set()        # {} makes a dict
colors = {"red", "blue"}
letters = set("hello")   # {'h', 'e', 'l', 'o'}
```

## Add and remove

```python
colors.add("green")
colors.discard("red")   # no error if missing
```

## Look up a value

Checking a set is fast, even when it is very large.

```python
if "blue" in colors:
    print("found")
```

## Size

```python
len(colors)
```
