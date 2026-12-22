# Loops

A loop runs the same code again and again.

## for loop

Goes through the items one at a time.

```python
for fruit in ["apple", "mango"]:
    print(fruit)
```

## Loop over numbers (range)

The end is not included.

```python
list(range(4))          # [0, 1, 2, 3]
list(range(2, 5))       # [2, 3, 4]
list(range(0, 10, 3))   # [0, 3, 6, 9]
list(range(3, 0, -1))   # [3, 2, 1]

for i in range(3):
    print(i)
```

## while loop

Runs as long as the condition is true. Change something inside, or it never ends.

```python
n = 3
while n > 0:
    print(n)
    n -= 1
```

## Stop early (break)

```python
for n in [4, 7, 10]:
    if n > 5:
        print("found", n)
        break
```

## Skip one round (continue)

```python
for n in range(5):
    if n % 2 == 0:
        continue
    print(n)    # 1, then 3
```

## else after a loop

Runs only if the loop was not stopped by `break`.

```python
for n in [1, 3, 5]:
    if n == 4:
        break
else:
    print("4 is not there")
```

## Loop inside a loop

The inner loop runs fully for every round of the outer one.

```python
for row in range(2):
    for col in range(3):
        print(row, col)
```

## Index and value together

```python
for i, letter in enumerate("abc"):
    print(i, letter)
```

## Two lists together (zip)

Stops at the end of the shorter one.

```python
names = ["Asha", "Ravi"]
ages = [21, 19]
for name, age in zip(names, ages):
    print(name, age)
```

## Loop backwards

```python
for n in reversed([1, 2, 3]):
    print(n)
```

## Add up in a loop

```python
total = 0
for n in [5, 10, 15]:
    total += n
print(total)    # 30
```
