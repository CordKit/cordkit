<script lang="ts">
  import '@cordkit/web/element';

  let text = $state('Hello from Svelte');
</script>

<label>Svelte message <input bind:value={text} maxlength="160" /></label>
<cordkit-preview payload={{ author: 'Maya', content: text }} theme="dark"></cordkit-preview>
