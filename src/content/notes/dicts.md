# Dicts

A dict stores values under keys, so you can find a value quickly by its key.

## Make a dict

```python
ages = {}
ages["Asha"] = 21
ages["Ravi"] = 19
```

## Look up a key

`in` checks keys, not values.

```python
if "Asha" in ages:
    print(ages["Asha"])

ages.get("Kiran", 0)   # 0 when the key is missing
```

## Count things

```python
counts = {}
for letter in "hello":
    counts[letter] = counts.get(letter, 0) + 1
```

## Loop over a dict

```python
for name, age in ages.items():
    print(name, age)
```

## Loop with index

`enumerate` gives the index and the value together.

```python
for i, fruit in enumerate(["apple", "mango"]):
    print(i, fruit)
```
