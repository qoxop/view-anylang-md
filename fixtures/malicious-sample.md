# Unsafe Markdown

<script>alert('xss')</script>

<img src="javascript:alert(1)" onerror="alert(2)">

[bad](javascript:alert(3))

<iframe src="https://example.com"></iframe>

<style>body { display: none; }</style>
