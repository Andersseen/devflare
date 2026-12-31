import { renderValue } from '@flowview/runtime';

export function render(context) {
  let output = '';
  output += '<div';
  output += ' class="card"';
  output += ' and-layout="vertical gap:md align:center"';
  output += ' and-motion="fade-in slide-in-up"';
  output += ' and-motion-trigger="enter"';
  output += ' and-motion-duration="600ms"';
  output += '>';
    output += '\n\n  ';
    output += '<div and-layout="horizontal justify:center align:center gap:sm">\n    <and-icon name="user" size="24"></and-icon>\n    <span and-text="h6 weight:bold color:foreground">DevAuth</span>\n  </div>';
    output += '\n\n  ';
    output += '<div';
    output += ' and-layout="vertical gap:xs"';
    output += '>';
      output += '\n    ';
      output += '<h1 and-text="h4 align:center color:foreground">You are signed in</h1>';
      output += '\n    ';
      output += '<p';
      output += ' and-text="p-sm align:center color:muted"';
      output += '>';
        output += renderValue(context.email);
      output += '</p>';
      output += '\n  ';
    output += '</div>';
    output += '\n\n  ';
    output += '<p id="message" class="message" role="alert"></p>';
    output += '\n\n  ';
    output += '<p and-text="p-xs align:center color:muted">\n    This is the identity provider itself, not an application. Open the app you\n    want to use and sign in from there — it will bring you back here only if it\n    needs you to authenticate.\n  </p>';
    output += '\n\n  ';
    output += '<button type="button" class="btn btn-outline btn-full" id="others-btn">\n    <and-icon name="lock" size="16"></and-icon>\n    Close the other sessions\n  </button>';
    output += '\n\n  ';
    output += '<button type="button" class="btn btn-outline btn-full" id="signout-btn">\n    <and-icon name="arrow-right" size="16"></and-icon>\n    Sign out\n  </button>';
    output += '\n';
  output += '</div>';
  output += '\n\n<script type="module">\n  (function() {\n    const { showMessage, setBusy } = window.authPage;\n    const button = document.getElementById(\'signout-btn\');\n\n    const othersBtn = document.getElementById(\'others-btn\');\n\n    // Every session of this account except the one in this browser. The provider\n    // signs a five-minute copy of each session into its cookie, so another\n    // browser can stay signed in here for that long.\n    othersBtn.addEventListener(\'click\', async function() {\n      showMessage(\'\');\n      setBusy(othersBtn, true);\n\n      try {\n        const res = await fetch(\'/api/auth/revoke-other-sessions\', {\n          method: \'POST\',\n          headers: { \'Content-Type\': \'application/json\' },\n          credentials: \'include\',\n          body: \'{}\'\n        });\n\n        if (!res.ok) {\n          const data = await res.json().catch(function() { return {}; });\n          throw new Error(data.message || data.error || \'Could not close the other sessions\');\n        }\n\n        showMessage(\n          \'Your other sessions are closed. It can take up to five minutes to reach every browser.\',\n          \'success\'\n        );\n      } catch (err) {\n        showMessage(err.message || \'Could not close the other sessions\', \'error\');\n      } finally {\n        setBusy(othersBtn, false);\n      }\n    });\n\n    button.addEventListener(\'click\', async function() {\n      setBusy(button, true);\n\n      try {\n        const res = await fetch(\'/api/auth/sign-out\', {\n          method: \'POST\',\n          headers: { \'Content-Type\': \'application/json\' },\n          credentials: \'include\',\n          body: \'{}\'\n        });\n\n        if (!res.ok) {\n          const data = await res.json().catch(function() { return {}; });\n          throw new Error(data.message || data.error || \'Could not sign out\');\n        }\n\n        window.location.href = \'/login\';\n      } catch (err) {\n        setBusy(button, false);\n        showMessage(err.message || \'Could not sign out\', \'error\');\n      }\n    });\n  })();\n</script>\n';

  return output;
}
