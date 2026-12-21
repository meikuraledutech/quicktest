# Sorting

## Sort a list

```python
nums = [3, 1, 2]
sorted(nums)    # a new list: [1, 2, 3]
nums.sort()     # changes nums, returns None
```

## Largest first

```python
sorted(nums, reverse=True)
```

## Sort by part of an item

`key` picks what to compare.

```python
people = [("Ravi", 19), ("Asha", 21)]
sorted(people, key=lambda p: p[1])
```

## Lists of pairs

Pairs sort by their first value, then by their second.

```python
sorted([[2, 5], [1, 9], [2, 1]])
# [[1, 9], [2, 1], [2, 5]]
```

## Larger and smaller

```python
max(3, 8)   # 8
min(3, 8)   # 3
```
