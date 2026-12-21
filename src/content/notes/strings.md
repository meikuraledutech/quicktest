# Strings

Strings can't be changed. Every method returns a new string.

## Index and slice

```python
word = "python"
word[0]      # 'p'
word[-1]     # 'n'
word[1:4]    # 'yth'   end is not included
word[::2]    # 'pto'   every second letter
```

## Upper and lower case

```python
"Hello".lower()   # 'hello'
"Hello".upper()   # 'HELLO'
```

## Check characters

```python
"a".isalpha()   # letter
"7".isdigit()   # digit
"a".isalnum()   # letter or digit
```

## Split and join

```python
"a b c".split()         # ['a', 'b', 'c']
"-".join(["a", "b"])    # 'a-b'
```

## Loop over letters

```python
for letter in word:
    print(letter)
```
