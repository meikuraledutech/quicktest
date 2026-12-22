# Functions

A function is a piece of code with a name, which you can use many times.

## Make and call a function

```python
def greet(name):
    print("Hello", name)

greet("Asha")    # Hello Asha
```

## Return a value

`return` gives a value back and ends the function. Without it, the function returns `None`.

```python
def add(a, b):
    return a + b

add(2, 3)    # 5
```

## Return several values

```python
def small_and_large(a, b):
    return min(a, b), max(a, b)

low, high = small_and_large(8, 3)
low     # 3
high    # 8
```

## Default values

Used when the caller leaves that argument out.

```python
def power(n, times=2):
    return n ** times

power(5)       # 25
power(5, 3)    # 125
```

Don't use a list or dict as a default: every call would share the same one. Use `None` instead.

```python
def add_item(item, items=None):
    if items is None:
        items = []
    items.append(item)
    return items
```

## Name the arguments

With names, the order doesn't matter.

```python
power(times=3, n=2)    # 8
```

## Any number of arguments

`*args` collects them in a tuple, and `**kwargs` collects the named ones in a dict.

```python
def total(*args):
    return sum(args)

def show(**kwargs):
    return kwargs

total(1, 2, 3)     # 6
show(a=1, b=2)     # {'a': 1, 'b': 2}
```

## Local and global names

A name made inside a function exists only there. Use `global` to change one from outside.

```python
count = 0

def add_one():
    global count
    count += 1

add_one()
count    # 1
```

## Short functions (lambda)

```python
double = lambda n: n * 2
double(4)    # 8
```

## A function that calls itself

This is recursion. It needs a case where it stops.

```python
def count_down(n):
    if n == 0:
        print("go")
        return
    print(n)
    count_down(n - 1)

count_down(2)
# 2
# 1
# go
```

## Functions in a class

A function in a class is a method. Its first parameter is `self`, and it calls the others through `self`.

```python
class Solution:
    def double(self, n):
        return n * 2

    def double_twice(self, n):
        return self.double(self.double(n))

Solution().double_twice(3)    # 12
```

## Type hints

They say which types are expected. Python doesn't check them.

```python
def is_even(n: int) -> bool:
    return n % 2 == 0
```
