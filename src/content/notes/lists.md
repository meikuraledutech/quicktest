# Lists

A list keeps values in order. You can change it, and it can hold the same value twice.

## Make a list

```python
empty = []
nums = [4, 1, 3]
zeros = [0] * 3      # [0, 0, 0]
list("abc")          # ['a', 'b', 'c']
```

## Get items

The first index is 0. Negative numbers count from the end.

```python
nums = [4, 1, 3]
nums[0]      # 4
nums[-1]     # 3
len(nums)    # 3
```

## Slice

The end is not included. A slice is a new list.

```python
nums = [10, 20, 30, 40]
nums[1:3]     # [20, 30]
nums[:2]      # [10, 20]
nums[2:]      # [30, 40]
nums[::-1]    # [40, 30, 20, 10]
```

## Change and add items

```python
nums = [1, 2]
nums[0] = 9            # [9, 2]
nums.append(3)         # [9, 2, 3]
nums.insert(1, 5)      # [9, 5, 2, 3]
nums.extend([7, 8])    # [9, 5, 2, 3, 7, 8]
[1, 2] + [3]           # [1, 2, 3]
```

## Remove items

```python
nums = [5, 6, 7, 6]
nums.pop()        # 6   removes the last one
nums.pop(0)       # 5   removes by index
nums.remove(7)    # removes by value, error if missing
del nums[0]       # removes by index
nums.clear()      # removes everything
```

## Find items

```python
nums = [4, 1, 4]
1 in nums        # True
nums.index(4)    # 0   the first one, error if missing
nums.count(4)    # 2
```

## Add up, smallest and largest

```python
nums = [4, 1, 3]
sum(nums)    # 8
min(nums)    # 1
max(nums)    # 4
```

## Build a list from another (comprehension)

```python
nums = [1, 2, 3, 4]
[n * n for n in nums]              # [1, 4, 9, 16]
[n for n in nums if n % 2 == 0]    # [2, 4]
```

## Copy a list

`=` doesn't copy: both names mean the same list.

```python
a = [1, 2]
b = a
c = a.copy()
a.append(3)
b    # [1, 2, 3]
c    # [1, 2]
```

## Reverse a list

```python
nums = [1, 2, 3]
nums.reverse()    # changes nums, returns None
nums              # [3, 2, 1]
```

## Lists inside a list

```python
grid = [[1, 2], [3, 4]]
grid[1][0]    # 3

rows = [[0] * 3 for _ in range(2)]    # [[0, 0, 0], [0, 0, 0]]
```

Don't write `[[0] * 3] * 2`: both rows would be the same list.

## Tuples

Like a list, but it can't be changed.

```python
point = (3, 5)
x, y = point
```
