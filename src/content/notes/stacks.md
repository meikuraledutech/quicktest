# Stacks

In a stack, the last item added is the first one removed. A Python list works as a stack.

## Push and pop

```python
stack = []
stack.append("a")
stack.append("b")
stack.pop()     # 'b'
```

## Look at the top

```python
stack[-1]       # error if the stack is empty
```

## Check if it's empty

An empty list counts as false.

```python
if stack:
    print("has items")
if not stack:
    print("empty")
```
