import { useContext, useState } from "react"
import { Box, Button, TextField } from "@mui/material"
import { Stack } from "@mui/system"
import { AppContext } from "../Classes/AppContext"

export const DataInterface = () => {
    const {
        incomingMessages,
        sendDataMessage
        } = useContext(AppContext)

    const [outMessage, setOutMessage] = useState<string>('')

    return (
        <Stack direction="row" sx={{ gap: 1 }}>
            <Box sx={{ height: '20vh', overflow: 'auto', flexGrow: 1 }}>
                <Stack sx={{ gap: 1, flexGrow: 1 }}>
                    {incomingMessages.map((record) => 
                        <TextField
                            id={record.id}
                            key={record.id}
                            multiline
                            focused
                            slotProps={{
                                input: { readOnly: true }
                            }}
                            label={record.src}
                            value={record.message}
                            color={ record.src == "self" ? "primary" : "secondary"}
                        />)
                    }
                </Stack>
            </Box>
            <Stack>
                <TextField
                    sx={{width:'200'}}
                        id="send-message"
                        key="send-message"
                        multiline
                        label="Message"
                        value={outMessage}
                        onChange={(e) => setOutMessage(e.target.value)}/>
                <Button onClick={() => { 
                    sendDataMessage(outMessage)
                    setOutMessage('')
                }} variant="contained">
                    Send
                </Button> 
            </Stack>
        </Stack>
    )
}